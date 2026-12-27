"""Mix generated dialogue at the original subtitle times, with optional local source audio."""

import argparse
import json
import subprocess

import numpy as np
import soundfile as sf
from dataset import MS, RATE, recordings
from episode import DATA, EP, LOCAL, REFS, RENDERS, dest, key, parts, rows, save_inputs
from synthesize import fit


def source():
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(recordings() / f"episode-{EP}.webm"),
            "-map",
            "0:a:0",
            "-af",
            f"aresample={RATE}:async=1:first_pts=0",
            "-ac",
            "1",
            "-f",
            "s16le",
            "-",
        ]
    )
    return np.frombuffer(raw, dtype="<i2")


def place_gap(track, original, left, right, origin):
    # Short gaps usually contain the next voice leading its subtitle.
    if right - left < 1750:
        return
    a, b = left + 280, right - 280
    gap = original[a * MS : b * MS].astype("float32") * (0.68 / 32768)
    fade = np.linspace(0, 1, 300 * MS)
    gap[: len(fade)] *= fade
    gap[-len(fade) :] *= fade[::-1]
    track[(a - origin) * MS : (b - origin) * MS] = gap


def reduce_pauses(signal, available):
    """Spend excess silence before accelerating a tightly timed delivery."""
    if len(signal) <= available * 1.15:
        return signal
    step = 10 * MS
    envelope = np.max(
        np.abs(np.pad(signal, (0, (-len(signal)) % step)).reshape(-1, step)), axis=1
    )
    quiet = envelope < max(0.001, envelope.max() * 0.04)
    chunks = []
    cursor = 0
    for a, b in np.flatnonzero(np.diff(np.r_[False, quiet, False])).reshape(-1, 2):
        if b - a <= 21:
            continue
        # Keep 70 ms of room at either side of a pause.
        chunks.append(signal[cursor : (a + 7) * step])
        cursor = (b - 7) * step
    chunks.append(signal[cursor:])
    return np.concatenate(chunks)


def synthetic_take(row):
    samples, rate = sf.read(dest(row), dtype="float32")
    if rate != RATE or samples.ndim != 1 or not np.isfinite(samples).all():
        raise ValueError(row["id"])
    return samples


def chorus(voices, seconds):
    out = np.zeros(round(seconds * RATE), dtype="float32")
    for i, voice in enumerate(voices):
        delay = i * 25 * MS
        take = fit(synthetic_take(voice), (len(out) - delay) / RATE)
        out[delay : delay + len(take)] += take / len(voices)
    return out


def mix(public=False):
    lines = list(rows())
    save_inputs(lines)
    refs = REFS
    bounds = {}
    for path in [DATA / "excluded.jsonl", *DATA.glob("*/manifest.jsonl")]:
        for row in map(json.loads, path.read_text().splitlines()):
            if row["episode"] == EP:
                bounds[row["id"]] = row
    original = None if public else source()
    origin = lines[0]["start"]
    end = lines[-1]["end"] + 1500
    track = np.zeros((end - origin) * MS, dtype="float32")
    left = origin
    last_finish = origin
    for i, r in enumerate(lines):
        uid = r["id"]
        start = r["start"]
        stop = min(
            lines[i + 1]["start"] - 22 if i + 1 < len(lines) else end, r["end"] + 680
        )
        if uid.startswith("ep1-s1-"):
            stop = min(r["end"] + 240, lines[i + 1]["start"] - 28, 115000)
        name = r["speaker"]
        clip = bounds.get(uid)
        if clip and clip["speaker"] == name and clip["cues"][0]["start"] == start:
            a, b = clip["start_ms"], clip["end_ms"]
        else:
            a, b = start, r["end"]
        if name in refs or name in LOCAL:
            samples = synthetic_take(r)
            r["source"] = "synthetic"
            r["reference"] = refs[name]["id"] if name in refs else key(r)
            assert r["reference"] != uid
        elif public:
            voices = parts(r)
            if not voices:
                r.update(
                    source="subtitle", mix_start=start, mixed_ms=0, review=False, jaw=[]
                )
                continue
            samples = chorus(voices, (stop - start) / 1000)
            r["source"] = "synthetic"
            r["parts"] = [v["id"] for v in voices]
        else:
            # Keep group performances and the one character with no second line.
            samples = original[a * MS : b * MS].astype("float32") / 32768
            r["source"] = "original"
        if not len(samples) or not np.isfinite(samples).all():
            raise ValueError(uid)
        r["raw_ms"] = round(len(samples) / MS)
        if not uid.startswith("ep1-s1-"):
            samples = reduce_pauses(samples, (stop - start) * MS)
            # Borrow only a small lead from an unoccupied gap. Preserve SRT times in the manifest.
            if len(samples) > (stop - start) * MS * 1.3:
                start = min(start, max(start - 160, last_finish + 35))
        r["mix_start"] = start
        seconds = (stop - start) / 1000
        r["review"] = bool(
            len(samples) > seconds * RATE * 1.55 or len(samples) < 0.32 * RATE
        )
        wave = fit(samples, seconds)
        if original is not None:
            place_gap(track, original, left, min(start, a), origin)
        offset = (start - origin) * MS
        track[offset : offset + len(wave)] = wave
        left = max(stop, b)
        r["mixed_ms"] = round(len(wave) / MS)
        last_finish = start + r["mixed_ms"]
        # One energy value per animation frame, including silences inside lines.
        frames = np.pad(wave, (0, (-len(wave)) % (40 * MS))).reshape(-1, 40 * MS)
        rms = np.sqrt(np.mean(frames**2, axis=1))
        r["jaw"] = np.clip(np.round((rms - 0.009) * 110), 0, 15).astype(int).tolist()
    name = f"episode-{EP}-" + ("public" if public else "dub")
    out = RENDERS / (name + ".wav")
    tmp = out.with_suffix(".part.wav")
    sf.write(tmp, track, RATE)
    tmp.replace(out)
    (RENDERS / (name + ".json")).write_text(
        json.dumps(lines, ensure_ascii=False, indent=2)
    )
    synthetic = sum(r["source"] == "synthetic" for r in lines)
    print(
        synthetic,
        "synthetic,",
        len(lines) - synthetic,
        "subtitle only," if public else "original,",
        sum(r["review"] for r in lines),
        "for timing review",
    )
    if not public:
        mp3(out)


def mp3(path):
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(path),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "128k",
            "-metadata",
            "title=同福客栈 · 合成配音试听",
            str(path.with_suffix(".mp3")),
        ],
        check=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--public", action="store_true")
    mix(public=parser.parse_args().public)
