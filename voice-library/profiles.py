"""Source-only speaker profiles, temporal checks and held-out evaluation."""

import argparse
import collections
import itertools
import json
import os
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, HELD_OUT, RATE, dump, energy, norm, read_rows, rows_to, sha

os.environ["HF_HUB_OFFLINE"] = "1"


def read_clip(row):
    path = DATA / row["audio"]
    y, sr = sf.read(path, dtype="float32")
    if sr != RATE or y.ndim != 1 or sha(path) != row["sha256"]:
        raise ValueError(row["id"])
    return y


def unit(x):
    return x / np.maximum(1e-8, np.linalg.norm(x, axis=-1, keepdims=True))


def alignment_check(model, group):
    from scipy.signal import resample_poly

    # Pack independent utterances with silence between them. Do not use the
    # packed audio as a prompt. Reject drift beyond each utterance's own edges.
    audio = []
    turns = []
    tokens = []
    for row in group:
        y = read_clip(row)
        words = model.aligner_processor.tokenize_chinese_mixed(row["text"])
        audio.append(np.zeros(4000, dtype=np.float32))
        offset = sum(map(len, audio)) // 16
        audio.append(resample_poly(y, 2, 3))
        turns.append((row, offset, len(tokens), words, energy(y * 32768)))
        tokens += words
    audio.append(np.zeros(4000, dtype=np.float32))
    ts = model.generate(
        audio=np.concatenate(audio), text=" ".join(tokens), language="Chinese"
    )
    if [t.text for t in ts] != tokens:
        raise ValueError("aligner token mismatch")
    for r, offset, k, words, db in turns:
        spans = [
            (round(t.start_time * 1000) - offset, round(t.end_time * 1000) - offset)
            for t in ts[k : k + len(words)]
        ]
        dur = r["end_ms"] - r["start_ms"]
        left, right = spans[0][0], spans[-1][1]
        active = np.flatnonzero(db > r["db90"] - 18) * 10
        flags = []
        if not (-40 <= left <= 520 and -60 <= dur - right <= 600):
            flags.append("timing")
        if any(b[0] - a[1] > 600 for a, b in itertools.pairwise(spans)) or any(
            b - a > 900 for a, b in spans
        ):
            flags.append("irregular_speech")
        if len(active) == 0 or active[0] < left - 125 or active[-1] > right + 125:
            flags.append("unexplained_activity")
        if sum(b - a < 25 for a, b in spans) > len(words) * 0.12:
            flags.append("skipped_words")
        r["alignment"] = {"spans": spans, "flags": flags}


def encode(model, wav):
    import mlx.core as mx

    return np.asarray(
        model.extract_speaker_embedding(mx.array(wav)).astype(mx.float32)
    )[0]


def scan(models):
    from mlx_audio.stt.utils import load_model
    from mlx_audio.tts.utils import load_model as load_tts

    rows = []
    for p in sorted((DATA / "characters").glob("*/inventory.jsonl")):
        rows.extend(r for r in read_rows(p) if not r["flags"])
    print("Checking", len(rows), "clips", flush=True)
    aligner = load_model(str(models / "align"))
    group = []
    for i, row in enumerate(rows):
        group.append(row)
        if (
            sum(r["end_ms"] - r["start_ms"] + 250 for r in group) >= 17000
            or i == len(rows) - 1
        ):
            alignment_check(aligner, group)
            group = []
        if i % 150 == 0:
            print("aligned", i, flush=True)
    rows_to(DATA / "alignment.jsonl", rows)
    del aligner
    tts = load_tts(str(models / "qwen"))
    vectors = {
        r["id"]: encode(tts, read_clip(r)) for r in rows if not r["alignment"]["flags"]
    }
    np.savez(DATA / "vectors.npz", **vectors)
    print("passed timing", len(vectors), flush=True)


def refine(models):
    """Retry ambiguous block boundaries in isolation, preserving both estimates."""
    from mlx_audio.stt.utils import load_model
    from mlx_audio.tts.utils import load_model as load_tts

    records = read_rows(DATA / "alignment.jsonl")
    aligner = load_model(str(models / "align"))
    passed = []
    for r in records:
        if (r["episode"] in HELD_OUT or r["speaker"] in ("邢育森", "小米")) and r[
            "alignment"
        ]["flags"]:
            r["block_alignment"] = r["alignment"]
            alignment_check(aligner, [r])
            if not r["alignment"]["flags"]:
                passed.append(r)
    del aligner
    vectors = dict(np.load(DATA / "vectors.npz"))
    tts = load_tts(str(models / "qwen"))
    for r in passed:
        vectors[r["id"]] = encode(tts, read_clip(r))
    rows_to(DATA / "alignment.jsonl", records)
    np.savez(DATA / "vectors.npz", **vectors)
    print("additional isolated checks", len(passed), flush=True)


def aggregate(vectors):
    # Normalized mean with the typical original magnitude for the talker's
    # speaker token. A unit-length token would be much too quiet in this space.
    return unit(unit(vectors).mean(axis=0)) * np.median(np.linalg.norm(vectors, axis=1))


def score_rows(records, vs):
    sources = collections.defaultdict(list)
    for r in records:
        if r["episode"] not in HELD_OUT and r["id"] in vs:
            sources[r["speaker"]].append(r)
    center = np.mean(
        [
            unit(np.stack([vs[r["id"]] for r in rows])).mean(0)
            for rows in sources.values()
            if len(rows) >= 10
        ],
        axis=0,
    )
    z = {uid: unit(unit(v) - center) for uid, v in vs.items()}
    centroids = {
        name: unit(np.mean([z[r["id"]] for r in rows], axis=0))
        for name, rows in sources.items()
        if len(rows) >= 5
    }
    for name, rows in sources.items():
        for r in rows:
            other = [z[o["id"]] for o in rows if o["episode"] != r["episode"]]
            embedding = z[r["id"]]
            nearest = max(
                float(embedding @ c) for n, c in centroids.items() if n != name
            )
            own = float(embedding @ unit(np.mean(other, axis=0))) if other else -1.0
            r["cross_episode_cosine"] = round(own, 5)
            r["margin"] = round(own - nearest, 5)
            r["score"] = round(
                own + min(0.25, own - nearest) * 0.35 + r["rank"] * 0.002, 5
            )
    return sources, center


def diverse(rows):
    result = []
    seen = set()
    for r in sorted(rows, key=lambda r: -r["score"]):
        if r["margin"] < 0.025 or r["cross_episode_cosine"] < 0.18:
            continue
        keys = {r["episode"], r["line_id"], r["sha256"], norm(r["text"])}
        if keys & seen:
            continue
        seen.update(keys)
        result.append(r)
        if len(result) >= 16:
            break
    return result


def verify_source(rows, speaker, targets):
    used = set()
    for r in rows:
        if (
            r["episode"] in HELD_OUT
            or r["speaker"] != speaker
            or r["flags"]
            or r["kind"] != "solo"
            or r["alignment"]["flags"]
            or r["split"] != "source"
            or not r["id"].startswith(f"ep{r['episode']}-")
        ):
            raise ValueError(f"unsafe source {r['id']}")
        if r["episode"] in used:
            raise ValueError("duplicate episode")
        used.add(r["episode"])
        for t in targets:
            if (
                r["id"] == t["id"]
                or r["line_id"] == t["id"].split("-c")[0]
                or t["id"].startswith(f"ep{r['episode']}-")
                or norm(t["text"]) == norm(r["text"])
                or r["sha256"] == t.get("sha256")
            ):
                raise ValueError(f"target leakage {r['id']} → {t['id']}")


def build():
    summary = json.loads((DATA / "inventory.json").read_text())
    records = read_rows(DATA / "alignment.jsonl")
    vs = dict(np.load(DATA / "vectors.npz"))
    sources, center = score_rows(records, vs)
    np.save(DATA / "center.npy", center)
    held = [r for r in records if r["episode"] in HELD_OUT and r["id"] in vs]
    profiles = {}
    for name, s in summary.items():
        folder = DATA / "characters" / name
        rows = sources[name]
        selected = diverse(rows)
        s.update(
            aligned=len(rows),
            consistent=len(selected),
            approved=0,
            status="no_candidate"
            if not rows
            else "insufficient_episode_or_speaker_evidence",
        )
        rows_to(folder / "screened.jsonl", rows)
        if len(selected) >= 5:
            verify_source(selected, name, held)
            profile = aggregate(np.stack([vs[r["id"]] for r in selected]))
            np.save(folder / "speaker.npy", profile)
            prompt = max(selected, key=lambda r: r["score"] + 0.003 * r["rank"])
            s.update(
                status="auto_screened",
                approved=len(selected),
                source_episodes=[r["episode"] for r in selected],
                prompt=prompt["id"],
                embedding_sha256=sha(folder / "speaker.npy"),
            )
            profiles[name] = unit(unit(profile) - center)
        rows_to(folder / "approved.jsonl", selected if s["approved"] else [])
        if rows:
            print(name, len(rows), len(selected), s["status"], flush=True)
    metrics = []
    for r in held:
        name = r["speaker"]
        if name not in profiles:
            continue
        z = unit(unit(vs[r["id"]]) - center)
        similarities = {n: round(float(z @ c), 4) for n, c in profiles.items()}
        prediction = max(similarities, key=similarities.get)
        metrics.append(
            {
                "id": r["id"],
                "speaker": name,
                "nearest": prediction,
                "scores": similarities,
            }
        )
    rows_to(DATA / "held-out.jsonl", metrics)
    dump(DATA / "profiles.json", summary)
    print(
        "Held-out retrieval",
        sum(r["speaker"] == r["nearest"] for r in metrics),
        len(metrics),
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--models", type=Path)
    p.add_argument("--refine", type=Path)
    args = p.parse_args()
    if args.models:
        scan(args.models)
    if args.refine:
        refine(args.refine)
    build()
