"""Estimate audible boundaries without touching any SRT."""

import json
import subprocess

import numpy as np
from dataset import EPISODES, HERE, read_cues, recordings
from mlx_audio.stt.utils import load_model


def chunks(cues):
    block = []
    for c in cues:
        if block and (
            c["end"] - block[0]["start"] > 23000 or c["start"] - block[-1]["end"] > 3000
        ):
            yield block
            block = []
        block.append(c)
    if block:
        yield block


def align(model, path):
    ep = int(path.parents[1].name)
    out = HERE / "data" / "timing" / f"{ep}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    cues = read_cues(path.parent)
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(recordings() / f"episode-{ep}.webm"),
            "-map",
            "0:a:0",
            "-af",
            "aresample=16000:async=1:first_pts=0",
            "-ac",
            "1",
            "-f",
            "f32le",
            "-",
        ]
    )
    pcm = np.frombuffer(raw, dtype="<f4")
    result = []
    for group in chunks(cues):
        origin = max(0, group[0]["start"] - 1250)
        end = group[-1]["end"] + 900
        words = [
            model.aligner_processor.tokenize_chinese_mixed(c["text"]) for c in group
        ]
        text = " ".join(w for turn in words for w in turn)
        timestamps = model.generate(
            audio=pcm[origin * 16 : end * 16], text=text, language="Chinese"
        )
        pos = 0
        for cue, tokens in zip(group, words):
            span = timestamps[pos : pos + len(tokens)]
            pos += len(tokens)
            assert [x.text for x in span] == tokens
            a, b = cue["start"], cue["end"]
            if span:
                a = origin + round(span[0].start_time * 1000)
                b = origin + round(span[-1].end_time * 1000)
            uncertain = (
                not span
                or b - a < 90
                or abs(a - cue["start"]) > 1200
                or abs(b - cue["end"]) > 1200
            )
            if uncertain:
                a, b = cue["start"], cue["end"]
            result.append(
                {
                    "id": cue["line_id"],
                    "text": cue["text"],
                    "start": a,
                    "end": b,
                    "uncertain": uncertain,
                }
            )
    # Never let adjacent predictions claim the same samples. Fall back and
    # flag both sides if independently decoded chunks disagree about order.
    for i in range(1, len(result)):
        left, right = result[i - 1 : i + 1]
        if left["end"] > right["start"]:
            mid = (left["end"] + right["start"]) // 2
            if mid - left["start"] >= 100 and right["end"] - mid >= 100:
                left["end"] = right["start"] = mid
            else:
                for k in (i - 1, i):
                    result[k].update(
                        start=cues[k]["start"], end=cues[k]["end"], uncertain=True
                    )
    out.write_text(json.dumps(result, ensure_ascii=False))
    print(ep, len(result), sum(m["uncertain"] for m in result), flush=True)


if __name__ == "__main__":
    model = load_model(str(HERE / "models" / "align"))
    for path in sorted(EPISODES.glob("*/clean[-_]match/script_w_id.json")):
        align(model, path)
