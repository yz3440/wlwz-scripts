"""Independently audit local corpus, profile provenance and public masters."""

import argparse
import collections
import hashlib
import json
import math
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, HELD_OUT, MS, RATE, dump, norm, read_cards, read_rows, sha
from profiles import aggregate, verify_source
from synthesize import OUT, originals, parts


def require(value, where):
    if not value:
        raise ValueError(where)


def corpus(root):
    inventory = {}
    ignored = {}
    counters = collections.Counter()
    episode_stats = []
    held = set()
    for ep in range(1, 81):
        folder = DATA / "episodes"
        info = json.loads((folder / f"{ep}.json").read_text())
        for path, digest in info["files"].items():
            require(sha(root / path) == digest, path)
        base = root / "content-output/episodes" / str(ep)
        (match,) = base.glob("clean?match")
        cards, lines = read_cards(ep, match, base / "subtitles.srt")
        rows = read_rows(folder / f"{ep}.jsonl")
        require(cards == [card for r in rows for card in r["cues"]], ep)
        require(
            set(lines) - {r["line_id"] for r in rows} == set(info["unused_lines"]), ep
        )
        counters.update(
            cues=len(cards),
            turns=len(rows),
            unused=len(info["unused_lines"]),
            untagged=sum(not c["line_id"] for c in cards),
        )
        episode_stats.append(
            {
                "episode": ep,
                "cards": len(cards),
                "turns": len(rows),
                "solo": sum("audio" in r for r in rows),
                "untagged": info["missing_tags"],
                "unused": len(info["unused_lines"]),
            }
        )
        for r in rows:
            uid = r["id"]
            require(
                uid not in inventory and uid not in ignored and r["episode"] == ep, uid
            )
            require(0 <= r["start_ms"] < r["end_ms"] <= info["duration_ms"], uid)
            if ep in HELD_OUT:
                held.add(norm(r["text"]))
            if r["kind"] != "solo":
                require("audio" not in r and r["identity"] == uid, uid)
                ignored[uid] = r
                counters[r["kind"]] += 1
            else:
                require(lines[r["line_id"]]["raw_speaker"] == r["raw_speaker"], uid)
                inventory[uid] = r
    require(
        ignored == {r["id"]: r for r in read_rows(DATA / "excluded.jsonl")},
        "excluded rows",
    )
    manifest = json.loads((DATA / "profiles.json").read_text())
    vectors = dict(np.load(DATA / "vectors.npz"))
    approved_episodes = set()
    fingerprints = set()
    for name, meta in manifest.items():
        folder = DATA / "characters" / name
        rows = read_rows(folder / "inventory.jsonl")
        expected = set()
        for r in rows:
            uid = r["id"]
            item = inventory.pop(uid)
            if item["split"] == "source" and norm(item["text"]) in held:
                item["flags"].append("held_out_text")
            require(item == r and name == r["speaker"], uid)
            path = DATA / r["audio"]
            info = sf.info(path)
            require(
                info.channels == 1
                and info.samplerate == RATE
                and info.subtype == "PCM_16",
                uid,
            )
            require(
                info.frames == (r["end_ms"] - r["start_ms"]) * MS
                and sha(path) == r["sha256"],
                uid,
            )
            counters["audio_ms"] += info.frames // MS
            counters["clips"] += 1
            if not r["flags"] and r["episode"] not in HELD_OUT:
                expected.add(uid)
        candidates = read_rows(folder / "candidates.jsonl")
        require({r["id"] for r in candidates} == expected, name)
        approved = read_rows(folder / "approved.jsonl")
        require(
            len(approved) == meta["approved"]
            and len(rows) == meta["clips"]
            and len(candidates) == meta["candidates"],
            name,
        )
        counters.update(
            candidates=len(candidates), approved=len(approved), profiles=bool(approved)
        )
        if not approved:
            continue
        verify_source(approved, name, [])
        require(
            len(approved) >= 5 and meta["prompt"] in {s["id"] for s in approved}, name
        )
        for source in approved:
            uid = source["id"]
            require(uid in expected and norm(source["text"]) not in held, uid)
            require(
                source["sha256"] not in fingerprints
                and source["margin"] >= 0.025
                and source["cross_episode_cosine"] >= 0.18,
                uid,
            )
            require(not any(c["flags"] for c in source["cues"]), uid)
            fingerprints.add(source["sha256"])
            approved_episodes.add(source["episode"])
        compare = aggregate(np.stack([vectors[r["id"]] for r in approved]))
        require(np.allclose(compare, np.load(folder / "speaker.npy")), name)
    require(not inventory, "unassigned clips")
    held_metrics = read_rows(DATA / "held-out.jsonl")
    counters.update(
        labels=len(manifest),
        candidate_labels=sum(bool(v["candidates"]) for v in manifest.values()),
        held_tested=len(held_metrics),
        held_nearest=sum(r["nearest"] == r["speaker"] for r in held_metrics),
    )
    print(counters, flush=True)
    dump(
        DATA / "verification.json",
        {
            "counts": counters,
            "episodes": episode_stats,
            "approved_episodes": sorted(approved_episodes),
        },
    )


def public(ep, out, handoff, legacy):
    stem = f"episode-{ep}-public"
    current = json.loads((out / f"{stem}.json").read_text())
    recorded = json.loads((out / "evidence" / f"{ep}.json").read_text())
    old, plan = originals(handoff, ep)
    base = handoff / "renders" / f"{stem}.wav"
    require(sha(base) == recorded["old_sha256"], base)
    prior, sr = sf.read(base, dtype="int16")
    clips = {r["id"]: r for p in legacy.glob("*/manifest.jsonl") for r in read_rows(p)}
    file = out / f"{stem}.wav"
    audio, rate = sf.read(file, dtype="int16")
    origin = old[0]["start"]
    frames = (old[-1]["end"] + 1500 - origin) * MS
    require(
        audio.shape == (frames,)
        and sr == rate == RATE
        and sf.info(file).subtype == "PCM_16",
        file,
    )
    require(np.abs(audio.astype(np.int32)).max() < 32767, file)
    counts = collections.Counter()
    profile_parts = collections.Counter()
    approved = {}
    for folder in (DATA / "characters").iterdir():
        if folder.is_dir():
            approved[folder.name] = read_rows(folder / "approved.jsonl")
    silent = 0
    cursor = 0
    for r, t, evidence in zip(current, old, recorded["rows"], strict=True):
        uid = r["id"]
        require(
            r["id"] == evidence["id"]
            and all(
                r[k] == t[k]
                for k in ("id", "speaker", "text", "start", "end", "source")
            ),
            uid,
        )
        require(t.get("parts") == r.get("parts"), uid)
        mode = r["mode"]
        require(mode == evidence["mode"], uid)
        if any(m["speaker"] == "吕秀才" for m in parts(t)):
            require(mode == "retained" and evidence["speaker_fallback"], uid)
        if ep == 1 and r["speaker"] == "小米":
            require(mode == "guarded_single", uid)
        if ep == 2 and r["speaker"] == "燕小六":
            unsafe = uid in {"ep2-s19-l29-c904", "ep2-s19-l29-c907", "ep2-s19-l29-c908"}
            require(mode == ("aggregate" if unsafe else "retained"), uid)
        counts[mode] += 1
        if r["source"] == "subtitle":
            require(not r["jaw"] and not r["mixed_ms"] and mode == "subtitle", uid)
            continue
        require(
            r["source"] == "synthetic"
            and r["start"] - 160 <= r["mix_start"] <= r["start"],
            uid,
        )
        a = (r["mix_start"] - origin) * MS
        b = a + r["mixed_ms"] * MS
        require(cursor <= a < b <= frames and not audio[cursor:a].any(), uid)
        silent += a - cursor
        cursor = b
        pcm = audio[a:b]
        require(
            pcm.any()
            and hashlib.sha256(pcm.tobytes()).hexdigest() == evidence["pcm_sha256"],
            uid,
        )
        require(
            len(r["jaw"]) == math.ceil(r["mixed_ms"] / 40)
            and all(0 <= v <= 15 for v in r["jaw"]),
            uid,
        )
        blocks = np.pad(pcm.astype("float32") / 32768, (0, (-len(pcm)) % 960)).reshape(
            -1, 960
        )
        envelope = np.rint((np.sqrt(np.mean(blocks**2, axis=1)) - 0.009) * 110).clip(
            0, 15
        )
        require(np.array_equal(r["jaw"], envelope), uid)
        counts["review"] += int(r["review"])
        if mode == "retained":
            require(
                np.array_equal(pcm, prior[a:b])
                and r["mix_start"] == t["mix_start"]
                and r["mixed_ms"] == t["mixed_ms"],
                uid,
            )
            counts["retained_timing"] += int(evidence.get("timing_fallback", False))
            counts["retained_speaker"] += int(evidence.get("speaker_fallback", False))
            for member, ref in zip(parts(t), evidence["references"], strict=True):
                name = member["speaker"]
                allowed = plan["local"].get(name) or [plan["references"][name]["id"]]
                require(ref in allowed and ref == t.get("reference", ref), uid)
                c = clips[ref]
                require(
                    c["speaker"] == name and c["line_id"] != uid.split("-c")[0], uid
                )
                if c["episode"] == ep:
                    require(c["end_ms"] <= r["start"] or c["start_ms"] >= r["end"], uid)
        else:
            require(mode in ("guarded_single", "aggregate"), uid)
            for member in parts(t):
                name = member["speaker"]
                item = evidence["parts"][member["id"]]
                path = out / "takes" / f"{member['id']}.wav"
                require(sha(path) == item["sha256"], uid)
                if mode == "guarded_single":
                    require(name == "小米" and ep == 1, uid)
                    sources = [
                        s
                        for s in read_rows(
                            DATA / "characters" / name / "screened.jsonl"
                        )
                        if s["id"] == "ep76-s22-l19-c709"
                    ]
                    require(len(sources) == 1 and sources[0]["margin"] >= 0.025, uid)
                else:
                    sources = approved[name]
                    require(len({s["episode"] for s in sources}) >= 5, uid)
                    profile_parts[name] += 1
                require(
                    [s["id"] for s in sources] == item["references"]
                    and item["prompt"] in item["references"],
                    uid,
                )
                require(item["prompt"] == r.get("reference", item["prompt"]), uid)
                require(
                    all(
                        s["episode"] >= 7
                        and s["line_id"] != uid.split("-c")[0]
                        and norm(s["text"]) != norm(r["text"])
                        and s["speaker"] == name
                        and not s["alignment"]["flags"]
                        and not s["flags"]
                        for s in sources
                    ),
                    uid,
                )
    require(not audio[cursor:].any(), file)
    silent += len(audio) - cursor
    result = {
        "episode": ep,
        "turns": len(current),
        "counts": counts,
        "profile_parts": profile_parts,
        "silent_samples": silent,
        "nonzero_gap_samples": 0,
        "overlaps": 0,
        "target_leaks": 0,
        "non_synthetic_audio": 0,
        "rate": rate,
        "origin_ms": origin,
        "frames": len(audio),
        "peak": int(abs(audio).max()),
        "wav_sha256": sha(file),
        "json_sha256": sha(out / f"{stem}.json"),
        "old_wav_sha256": sha(base),
        "evidence_sha256": sha(out / "evidence" / f"{ep}.json"),
    }
    dump(out / "checks" / f"{ep}.json", result)
    print(ep, counts, profile_parts, flush=True)
    return result


def report(out, episodes):
    require(
        [e["episode"] for e in episodes] == [1, 2, 3, 4, 5, 6], "incomplete release"
    )
    totals = sum(
        (collections.Counter(e["counts"]) for e in episodes), collections.Counter()
    )
    summary = {
        "turns": sum(e["turns"] for e in episodes),
        "counts": totals,
        "checks": [
            "release identity, order, speaker, text and timing",
            "24 kHz mono PCM16 and exact sample count",
            "all silence gaps zero, no overlap, 25 Hz jaw recomputed from PCM",
            "new references outside Episodes 1–6, no identical target text",
            "legacy synthetic slices byte-matched, no shared target script or overlapping reference time",
        ],
        "episodes": episodes,
    }
    dump(out / "verification.json", summary)
    files = [
        out / f"episode-{n}-public.{ext}"
        for n in range(1, 7)
        for ext in ("json", "wav")
    ] + [out / "verification.json"]
    (out / "SHA256SUMS").write_text("".join(f"{sha(p)}  {p.name}\n" for p in files))
    print("Final counts", totals, "SHA256SUMS", sha(out / "SHA256SUMS"))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--corpus", type=Path)
    p.add_argument("--handoff", type=Path)
    p.add_argument("--legacy-data", type=Path)
    p.add_argument("--out", type=Path, default=OUT)
    p.add_argument("--episodes", nargs="+", type=int, choices=range(1, 7))
    args = p.parse_args()
    if args.corpus:
        corpus(args.corpus)
    if args.episodes:
        results = [
            public(ep, args.out, args.handoff, args.legacy_data) for ep in args.episodes
        ]
        if len(results) == 6:
            report(args.out, results)
