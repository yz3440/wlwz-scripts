"""Paired old/new mastered takes versus independent real speech, by speaker."""

import argparse
import collections
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, HELD_OUT, MS, RATE, dump, norm, read_rows, sha
from profiles import encode, read_clip, unit
from scipy.signal import resample_poly
from synthesize import OUT, originals

NAMES = ("佟湘玉", "白展堂", "郭芙蓉", "李大嘴", "莫小贝", "吕秀才", "燕小六")


def prepare(y):
    mask = np.flatnonzero(np.abs(y) > 0.035 * np.max(np.abs(y)))
    y = y[max(0, mask[0] - 1200) : mask[-1] + 1201]
    return y * min(0.9 / np.max(np.abs(y)), 0.07 / np.mean(y**2) ** 0.5)


def pitch(y):
    # Normalized autocorrelation on voiced frames at a fixed 8 kHz rate.
    signal = resample_poly(y, 1, 3)
    x = np.lib.stride_tricks.sliding_window_view(signal, 400)[::160]
    x = x - np.mean(x, axis=1, keepdims=True)
    env = np.mean(x**2, axis=1)
    x = x[env > np.percentile(env, 90) * 0.04]
    auto = np.fft.irfft(abs(np.fft.rfft(x, n=1024)) ** 2)[:, :116]
    squared = np.pad(np.cumsum(x**2, axis=1), ((0, 0), (1, 0)))
    ac = auto / np.sqrt(
        np.maximum(1e-15, squared[:, 400:284:-1] * (squared[:, -1:] - squared[:, :116]))
    )
    peaks = (ac[:, 1:-1] > ac[:, 2:]) & (ac[:, 1:-1] >= ac[:, :-2])
    peaks[:, :18] = False
    high = ac[:, 1:-1] * peaks
    accepted = high.max(1) > 0.55
    lags = 1 + np.argmax(high >= high.max(1)[:, None] * 0.9, axis=1)[accepted]
    return round(float(np.median(8000 / lags)), 2) if len(lags) else None


def anchors(handoff, legacy, offset=0):
    # Omit every known prior prompt line, any overlapping source segment,
    # duplicate texts and anything ever used in the new profiles.
    clips = {r["id"]: r for p in legacy.glob("*/manifest.jsonl") for r in read_rows(p)}
    ids = set()
    for i in HELD_OUT:
        _, plan = originals(handoff, i)
        ids.update(ref["id"] for ref in plan["references"].values())
        ids.update(uid for pair in plan["local"].values() for uid in pair)
    no_use = [clips[uid] for uid in ids if uid in clips]
    tables = {}
    for name in NAMES:
        folder = DATA / "characters" / name
        rows = read_rows(folder / "inventory.jsonl")
        pool = []
        used = set()
        for r in sorted(rows, key=lambda r: (len(r["flags"]), -r["rank"])):
            if r["episode"] not in HELD_OUT or norm(r["text"]) in used:
                continue
            # Shorter or less isolated anchors are eligible for evaluation
            # only. They cannot pass through to any speaker profile.
            if (
                set(r["flags"]) - {"length", "edge", "noise_bed"}
                or r["end_ms"] - r["start_ms"] < 1600
            ):
                continue
            if r["db90"] - r["edge_db"] < 9 or r["db90"] - r["db10"] < 15:
                continue
            if any(
                r["line_id"] == c["line_id"]
                or (
                    r["episode"] == c["episode"]
                    and r["end_ms"] > c["start_ms"]
                    and r["start_ms"] < c["end_ms"]
                )
                for c in no_use
            ):
                continue
            used.add(norm(r["text"]))
            pool.append(r)
            if len(pool) == 12 + offset:
                break
        tables[name] = pool[offset:]
    return tables


def matched(out, handoff, episodes, anchor_table):
    banned = {r["line_id"] for pool in anchor_table.values() for r in pool}
    banned_text = {norm(r["text"]) for pool in anchor_table.values() for r in pool}
    pairs = collections.defaultdict(list)
    for ep in episodes:
        old, _ = originals(handoff, ep)
        stem = f"episode-{ep}-public"
        new = json.loads((out / f"{stem}.json").read_text())
        origin = new[0]["start"]
        candidates = collections.defaultdict(list)
        for t, r in zip(old, new, strict=True):
            if r["speaker"] not in NAMES or r["mode"] != "aggregate" or "parts" in r:
                continue
            if min(t["mixed_ms"], r["mixed_ms"]) < 1400 or r["review"] or t["review"]:
                continue
            if r["id"].split("-c")[0] in banned or norm(r["text"]) in banned_text:
                continue
            candidates[r["speaker"]].append((t, r))
        for name, items in candidates.items():
            rng = np.random.default_rng(234 + ep)
            rng.shuffle(items)
            for t, r in items[:12]:
                pairs[name].append(
                    (
                        t["id"],
                        [
                            (
                                directory / f"{stem}.wav",
                                (item["mix_start"] - origin) * MS,
                                item["mixed_ms"] * MS,
                            )
                            for item, directory in ((t, handoff / "renders"), (r, out))
                        ],
                    )
                )
    return pairs


def preview(out, handoff):
    """Assemble equal-stage A/B examples from verified synthetic PCM only."""
    folder = DATA / "demo"
    folder.mkdir(exist_ok=True)
    old, _ = originals(handoff, 1)
    origin = old[0]["start"]
    new = json.loads((out / "episode-1-public.json").read_text())
    summary = []
    audio = []
    for name in NAMES[:5]:
        pair = next(
            (a, b)
            for a, b in zip(old, new, strict=True)
            if b["mode"] == "aggregate"
            and a["speaker"] == name
            and not a["review"]
            and not b["review"]
            and 1800 <= min(a["mixed_ms"], b["mixed_ms"])
            and max(a["mixed_ms"], b["mixed_ms"]) < 3800
        )
        detail = {k: pair[0][k] for k in ("id", "speaker", "text")}
        for r, (label, folder_in) in zip(
            pair, [("previous", handoff / "renders"), ("updated", out)], strict=True
        ):
            if r["source"] != "synthetic":
                raise ValueError(r["id"])
            y, rate = sf.read(
                folder_in / "episode-1-public.wav",
                start=(r["mix_start"] - origin) * MS,
                frames=r["mixed_ms"] * MS,
                dtype="int16",
            )
            if rate != RATE or not y.any():
                raise ValueError(name)
            detail[label] = {"start_ms": sum(map(len, audio)) // MS, "ms": len(y) // MS}
            audio.extend(
                [y, np.zeros(MS * (400 if label == "previous" else 900), dtype="int16")]
            )
        summary.append(detail)
    dest = folder / "mastered.wav"
    sf.write(dest, np.concatenate(audio), RATE)
    dump(folder / "mastered.json", {"samples": summary, "sha256": sha(dest)})


def compare(args):
    from mlx_audio.tts.utils import load_model

    model = load_model(str(args.models / "qwen"))
    anchors_by_name = anchors(args.handoff, args.legacy_data)
    pairs = matched(args.out, args.handoff, args.episodes, anchors_by_name)
    center = np.load(DATA / "center.npy")
    directory = DATA / "evaluation"
    directory.mkdir(exist_ok=True)

    def measure(y):
        y = prepare(y)
        return unit(unit(encode(model, y)) - center), pitch(y)

    means = {}
    pitches = {}
    for name, rows in anchors_by_name.items():
        measured = [measure(read_clip(r)) for r in rows]
        means[name] = unit(np.mean([v for v, _ in measured], axis=0))
        pitches[name] = float(np.median([p for _, p in measured if p]))
    report = {}
    for name, items in pairs.items():
        samples = []
        for uid, pair in items:
            tests = []
            for file, start, frames in pair:
                y, sr = sf.read(file, start=start, frames=frames, dtype="float32")
                if sr != RATE:
                    raise ValueError(file)
                z, hz = measure(y)
                sims = {key: round(float(z @ c), 4) for key, c in means.items()}
                top = max(sims, key=sims.get)
                tests.append(
                    {
                        "own": sims[name],
                        "pitch": hz,
                        "nearest": top,
                        "margin": round(
                            sims[name] - max(v for k, v in sims.items() if k != name), 4
                        ),
                    }
                )
            samples.append({"id": uid, "prior": tests[0], "current": tests[1]})
        summary = {
            "real_pitch": pitches[name],
            "anchors": [r["id"] for r in anchors_by_name[name]],
            "n": len(samples),
        }
        for label in ("prior", "current"):
            tests = [s[label] for s in samples]
            summary[label] = {
                "cosine": round(float(np.mean([s["own"] for s in tests])), 4),
                "pitch": round(
                    float(np.median([s["pitch"] for s in tests if s["pitch"]])), 2
                ),
                "margin": round(float(np.mean([s["margin"] for s in tests])), 4),
                "nearest": collections.Counter(s["nearest"] for s in tests),
            }
        delta = np.array([s["current"]["own"] - s["prior"]["own"] for s in samples])
        rng = np.random.default_rng(22)
        summary["paired_delta"] = round(float(delta.mean()), 4)
        summary["bootstrap_95"] = np.round(
            np.quantile(
                rng.choice(delta, (2000, len(delta))).mean(axis=1), [0.025, 0.975]
            ),
            4,
        ).tolist()
        print(
            name,
            len(items),
            len(summary["anchors"]),
            pitches[name],
            summary["prior"],
            summary["current"],
            summary["bootstrap_95"],
            flush=True,
        )
        report[name] = dict(**summary, samples=samples)
    dump(
        directory / ("paired-" + "-".join(map(str, args.episodes)) + ".json"),
        {
            "results": report,
            "masters": {
                n: sha(args.out / f"episode-{n}-public.wav") for n in args.episodes
            },
        },
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--handoff", type=Path, required=True)
    parser.add_argument("--legacy-data", type=Path, required=True)
    parser.add_argument("--models", type=Path, required=True)
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument(
        "--episodes", nargs="+", type=int, choices=range(1, 7), required=True
    )
    args = parser.parse_args()
    if 1 in args.episodes:
        preview(args.out, args.handoff)
    compare(args)
