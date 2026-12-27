"""Measure independent reference similarity on a reproducible sample of the masters."""

import argparse
import collections
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from compare import pitch, prepare
from corpus import DATA, MS, RATE, dump, norm, read_rows, sha
from extension import EPISODES, WORK, banks, load_guests
from profiles import encode, read_clip, unit


def anchors(voices):
    names = {name.split(":")[0] for name in voices}
    excluded = [s for _, rows, _ in voices.values() for s in rows]
    used_texts = {norm(r["text"]) for r in excluded}
    samples = {}
    for name in sorted(names):
        rows = read_rows(DATA / "characters" / name / "inventory.jsonl")
        chosen = []
        # Test material is kept separate from speaker tokens and ICL cues.
        for r in sorted(
            rows,
            key=lambda x: (x["episode"] not in EPISODES, len(x["flags"]), -x["rank"]),
        ):
            if (
                set(r["flags"]) - {"length", "edge", "noise_bed"}
                or r["end_ms"] - r["start_ms"] < 1350
                or r["db90"] - r["edge_db"] < 7
                or r["db90"] - r["db10"] < 14
                or norm(r["text"]) in used_texts
            ):
                continue
            if any(
                c["line_id"] == r["line_id"]
                or (
                    c["episode"] == r["episode"]
                    and c["start_ms"] < r["end_ms"]
                    and c["end_ms"] > r["start_ms"]
                )
                for c in excluded
            ):
                continue
            chosen.append(r)
            used_texts.add(norm(r["text"]))
            if len(chosen) >= 12:
                break
        samples[name] = chosen
    return samples


def evaluate(models):
    from mlx_audio.tts.utils import load_model

    model = load_model(str(models / "qwen"))
    voices, center = banks()
    voices.update(load_guests())

    def measure(y):
        signal = prepare(y)
        return unit(unit(encode(model, signal)) - center), pitch(signal)

    means = {}
    stats = {}
    banned = set()
    table = anchors(voices)
    banned_texts = set()
    for name, samples in table.items():
        if not samples:
            continue
        banned.update(r["line_id"] for r in samples)
        banned_texts.update(norm(r["text"]) for r in samples)
        measured = [measure(read_clip(r)) for r in samples]
        means[name] = unit(np.mean([e for e, _ in measured], axis=0))
        stats[name] = {
            "anchors": [r["id"] for r in samples],
            "real_pitch": float(np.median([p for _, p in measured if p])),
        }
    details = collections.defaultdict(list)
    digests = {}
    for ep in EPISODES:
        wav = WORK / f"episode-{ep}-public.wav"
        digests[wav.name] = sha(wav)
        rows = json.loads(wav.with_suffix(".json").read_text())
        evidence = json.loads((WORK / "evidence" / f"{ep}.json").read_text())
        rng = np.random.default_rng(ep + 201)
        origin = rows[0]["start"]
        rng.shuffle(rows)
        count = collections.Counter()
        for row in rows:
            if (
                row["source"] != "synthetic"
                or "parts" in row
                or row["review"]
                or row["mixed_ms"] < 1300
                or row["id"].split("-c")[0] in banned
                or norm(row["text"]) in banned_texts
            ):
                continue
            name = evidence[row["id"]]["parts"][0]["voice"]
            if name not in means or count[name] >= 12:
                continue
            y, rate = sf.read(
                wav,
                start=(row["mix_start"] - origin) * MS,
                frames=row["mixed_ms"] * MS,
                dtype="float32",
            )
            if rate != RATE:
                raise ValueError(wav)
            vector, hz = measure(y)
            sims = {n: round(float(vector @ c), 4) for n, c in means.items()}
            details[name].append(
                {
                    "id": row["id"],
                    "nearest": max(sims, key=sims.get),
                    "own": sims[name],
                    "pitch": hz,
                }
            )
            count[name] += 1
    for name, results in details.items():
        stats[name].update(
            samples=len(results),
            nearest=collections.Counter(r["nearest"] for r in results),
            mean_own=round(float(np.mean([r["own"] for r in results])), 4),
            output_pitch=float(np.median([r["pitch"] for r in results if r["pitch"]])),
        )
        print(
            name,
            len(results),
            stats[name]["nearest"].get(name, 0),
            stats[name]["mean_own"],
            round(stats[name]["real_pitch"]),
            round(stats[name]["output_pitch"]),
            flush=True,
        )
    dump(
        WORK / "similarity.json",
        {"masters": digests, "summary": stats, "results": details},
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--models", type=Path, required=True)
    evaluate(p.parse_args().models)
