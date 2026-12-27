import argparse
from concurrent.futures import ProcessPoolExecutor
import os
import time
import cv2
from ocrmac import ocrmac
from PIL import Image

from utils.constants import VIDEO_META, get_output_episode_path


SAVE_FRAMES_FLAG = 0  # 0: no frames, 1: every frame with subtitles, 2: every frame
FRAME_STEP = 1  # sample every single frame
BATCH_SIZE = 200


def _ocr_batch(items):
    """Run macOS Vision OCR on a batch of (frame_idx, timestamp_ms, rgb_bytes, w, h)."""
    results = []
    for frame_idx, timestamp, rgb_bytes, w, h in items:
        pil_image = Image.frombytes("RGB", (w, h), rgb_bytes)
        annotations = ocrmac.OCR(
            pil_image,
            language_preference=["zh-Hans", "en-US"],
            recognition_level="accurate",
        ).recognize()

        if not annotations:
            results.append((frame_idx, None, None, timestamp))
        else:
            text = " ".join(ann[0].replace("\t", " ").replace("\n", " ") for ann in annotations)
            confidence = sum(ann[1] for ann in annotations) / len(annotations)
            results.append((frame_idx, text, confidence, timestamp))
    return results


def extract_subtitles(
    video_path: str,
    output_dir: str,
    x: int,
    y: int,
    w: int,
    h: int,
    workers: int = 8,
    save_frames_flag: int = SAVE_FRAMES_FLAG,
):
    video_file_name = os.path.splitext(os.path.basename(video_path))[0]
    print(f"Extracting subtitles for {video_file_name} (workers={workers})", flush=True)

    os.makedirs(output_dir, exist_ok=True)
    if save_frames_flag > 0:
        os.makedirs(os.path.join(output_dir, "frames"), exist_ok=True)

    cap = cv2.VideoCapture(video_path)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    wip_path = os.path.join(output_dir, "subtitles_wip.tsv")
    final_path = os.path.join(output_dir, "subtitles.tsv")

    t0 = time.time()
    frame_count = 0
    written_count = 0

    def write_results(f_out, batch_results):
        nonlocal written_count
        for f_idx, text, conf, ts in batch_results:
            f_out.write(f"{f_idx}\t{text}\t{conf}\t{ts}\n")
            written_count += 1
        f_out.flush()

    with open(wip_path, "w", encoding="utf-8") as f_out:
        f_out.write("frame\ttext\tconfidence\ttime\n")

        if workers <= 1:
            batch = []
            while True:
                success, frame = cap.read()
                if not success:
                    break
                timestamp = int(cap.get(cv2.CAP_PROP_POS_MSEC))
                if frame_count % FRAME_STEP == 0:
                    roi = frame[y : y + h, x : x + w]
                    rgb = cv2.cvtColor(roi, cv2.COLOR_BGR2RGB)
                    batch.append((frame_count, timestamp, rgb.tobytes(), w, h))
                    if len(batch) >= BATCH_SIZE:
                        write_results(f_out, _ocr_batch(batch))
                        batch = []
                        elapsed = time.time() - t0
                        fps = written_count / max(elapsed, 0.001)
                        print(
                            f"Progress: {written_count}/{total_frames} frames ({written_count/max(total_frames,1)*100:.1f}%, {fps:.1f} fps)",
                            flush=True,
                        )
                frame_count += 1
            if batch:
                write_results(f_out, _ocr_batch(batch))
        else:
            # Keep a bounded window of in-flight futures to limit memory while preserving frame order
            max_inflight = workers * 2
            pending = []
            batch = []

            with ProcessPoolExecutor(max_workers=workers) as executor:
                while True:
                    success, frame = cap.read()
                    if not success:
                        break
                    timestamp = int(cap.get(cv2.CAP_PROP_POS_MSEC))
                    if frame_count % FRAME_STEP == 0:
                        roi = frame[y : y + h, x : x + w]
                        rgb = cv2.cvtColor(roi, cv2.COLOR_BGR2RGB)
                        batch.append((frame_count, timestamp, rgb.tobytes(), w, h))
                        if len(batch) >= BATCH_SIZE:
                            pending.append(executor.submit(_ocr_batch, batch))
                            batch = []

                            while len(pending) >= max_inflight:
                                fut = pending.pop(0)
                                write_results(f_out, fut.result())
                                if written_count % 2000 == 0:
                                    elapsed = time.time() - t0
                                    fps = written_count / max(elapsed, 0.001)
                                    eta_min = (total_frames - written_count) / max(fps, 0.001) / 60
                                    print(
                                        f"Progress: {written_count}/{total_frames} ({written_count/max(total_frames,1)*100:.1f}%, {fps:.1f} fps, ETA {eta_min:.1f}m)",
                                        flush=True,
                                    )
                    frame_count += 1

                if batch:
                    pending.append(executor.submit(_ocr_batch, batch))

                for fut in pending:
                    write_results(f_out, fut.result())

    cap.release()
    os.replace(wip_path, final_path)
    elapsed = time.time() - t0
    print(
        f"Done {video_file_name}: {written_count} frames written to {final_path} in {elapsed/60:.2f} min ({written_count/max(elapsed,0.001):.1f} fps).",
        flush=True,
    )


def main():
    parser = argparse.ArgumentParser(description="Extract frame-level OCR subtitles to subtitles.tsv")
    parser.add_argument("--episode", type=int, nargs="*", help="Specific episode number(s) to process")
    parser.add_argument("--workers", type=int, default=8, help="Number of parallel OCR workers (default: 8)")
    parser.add_argument("--force", action="store_true", help="Overwrite existing subtitles.tsv")
    args = parser.parse_args()

    target_eps = set(args.episode) if args.episode else None

    for video_meta in VIDEO_META:
        if target_eps is not None and video_meta.episode_number not in target_eps:
            continue

        output_dir = get_output_episode_path(video_meta.episode_number)
        if not args.force and os.path.exists(os.path.join(output_dir, "subtitles.tsv")):
            print(f"Subtitles already extracted for episode {video_meta.episode_number}")
            continue

        extract_subtitles(
            video_path=video_meta.local_path,
            output_dir=output_dir,
            x=video_meta.subtitle_boundingbox.x,
            y=video_meta.subtitle_boundingbox.y,
            w=video_meta.subtitle_boundingbox.w,
            h=video_meta.subtitle_boundingbox.h,
            workers=args.workers,
        )


if __name__ == "__main__":
    main()
