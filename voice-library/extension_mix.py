"""Fit only generated takes to reviewed Episodes 7–10, then check every sample."""

import argparse
import collections
import hashlib
import json
import math
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, MS, RATE, dump, norm, sha
from extension import (
    EPISODES,
    GUESTS,
    WORK,
    banks,
    guest_check,
    jobs,
    key,
    lists,
    load_guests,
    resolve,
    valid,
)
from profiles import verify_source
from public_mix import fitting, jaw, reduce_pauses
from verify import require


def sources_for(items, voices):
    per_turn = collections.defaultdict(list)
    for name, group in items.items():
        _, sources, prompt = voices[name]
        for ref in sources:
            require(
                sha(DATA / ref["audio"]) == ref["sha256"]
                and not ref["alignment"]["flags"],
                ref["id"],
            )
        if name in GUESTS:
            for item in group:
                guest_check(prompt, item)
        else:
            verify_source(sources, name, group)
        for item in group:
            require(valid(item, voices[name]), f"missing or stale {item['id']}")
            uid = (
                item["id"].split("-c")[0]
                + "-c"
                + item["id"].split("-c")[1].split("-")[0]
            )
            per_turn[uid].append(item)
    return per_turn


def read_take(item):
    path = WORK / "takes" / f"{item['id']}.wav"
    samples, rate = sf.read(path, dtype="float32")
    require(
        rate == RATE
        and samples.ndim == 1
        and np.isfinite(samples).all()
        and len(samples) >= 2400
        and abs(samples).max() > 0.002,
        path,
    )
    return samples


def fitted(waves, available, fit):
    result = np.zeros(available * MS, dtype="float32")
    used = 0
    for i, wave in enumerate(waves):
        lead = min(25 * i, available // 5) * MS
        take = fit(wave, (len(result) - lead) / RATE)
        result[lead : lead + len(take)] += take / len(waves)
        used = max(used, lead + len(take))
    return np.rint(32767 * result[: min(available, round(used / MS)) * MS]).astype(
        "int16"
    )


def build(ep, lines, voices, fit):
    sources = sources_for(jobs(lines, voices), voices)
    origin, end = lines[0]["start"], lines[-1]["end"] + 1500
    track = np.zeros((end - origin) * MS, dtype="int16")
    cursor = origin
    manifest = []
    evidence = {}
    for i, original in enumerate(lines):
        row = {k: original[k] for k in ("id", "speaker", "text", "start", "end")}
        uid = row["id"]
        manifest.append(row)
        cast = resolve(original)
        members = {m["voice"]: m for m in sources.get(uid, [])}
        if not members:
            row.update(
                source="subtitle",
                mode="unsupported",
                mix_start=row["start"],
                mixed_ms=0,
                jaw=[],
                review=False,
            )
            continue
        require(set(cast) == set(members), uid)
        ordered = [members[n] for n in cast]
        waves = [read_take(t) for t in ordered]
        raw_ms = round(max(map(len, waves)) / MS)
        start = row["start"]
        deadline = min(
            lines[i + 1]["start"] - 22 if i + 1 < len(lines) else end, row["end"] + 680
        )
        waves = [reduce_pauses(y, (deadline - start) * MS) for y in waves]
        longest = max(map(len, waves))
        if longest > 1.3 * (deadline - start) * MS:
            start = min(start, max(cursor + 35, start - 160))
        available = deadline - start
        require(available > 0 and start >= cursor, uid)
        pcm = fitted(waves, available, fit)
        a = (start - origin) * MS
        track[a : a + len(pcm)] = pcm
        cursor = start + len(pcm) // MS
        if len(ordered) == 1:
            name = key(ordered[0])
            _, refs, representative = voices[name]
            mode = (
                "guarded_local"
                if representative["episode"] == ep
                else "aggregate"
                if len(refs) > 1
                else "guarded_single"
            )
            row.update(reference=representative["id"])
        else:
            row.update(parts=[m["id"] for m in ordered])
            mode = "ensemble"
        row.update(
            source="synthetic",
            mode=mode,
            mix_start=start,
            raw_ms=raw_ms,
            mixed_ms=len(pcm) // MS,
            review=bool(longest > available * MS * 1.55 or longest < RATE * 0.32),
            jaw=jaw(pcm),
        )
        evidence[uid] = {
            "pcm_sha256": hashlib.sha256(pcm.tobytes()).hexdigest(),
            "parts": [
                json.loads((WORK / "takes" / f"{m['id']}.json").read_text())
                for m in ordered
            ],
        }
    path = WORK / f"episode-{ep}-public.wav"
    sf.write(path, track, RATE, subtype="PCM_16")
    dump(path.with_suffix(".json"), manifest)
    dump(WORK / "evidence" / f"{ep}.json", evidence)


def verify(ep, lines, voices, cues):
    wav = WORK / f"episode-{ep}-public.wav"
    manifest = json.loads(wav.with_suffix(".json").read_text())
    evidence = json.loads((WORK / "evidence" / f"{ep}.json").read_text())
    pcm, rate = sf.read(wav, dtype="int16")
    origin = lines[0]["start"]
    frames = (lines[-1]["end"] + 1500 - origin) * MS
    require(
        rate == RATE and sf.info(wav).subtype == "PCM_16" and pcm.shape == (frames,),
        wav,
    )
    peak = int(np.max(np.abs(pcm.astype("int32"))))
    require(0 < peak < 32767, peak)
    silent = 0
    cursor = 0
    modes = collections.Counter()
    cast_counts = collections.Counter()
    flags = []
    for r, t in zip(manifest, lines, strict=True):
        uid = r["id"]
        require(
            all(r[k] == t[k] for k in ("id", "speaker", "text", "start", "end")), uid
        )
        cast = resolve(t)
        eligible = bool(cast) and all(key(dict(t, voice=n)) in voices for n in cast)
        modes[r["mode"]] += 1
        if not eligible:
            require(
                r["source"] == "subtitle"
                and not r["jaw"]
                and r["mixed_ms"] == 0
                and uid not in evidence,
                uid,
            )
            continue
        require(
            r["source"] == "synthetic"
            and r["start"] - 160 <= r["mix_start"] <= r["start"],
            uid,
        )
        a = (r["mix_start"] - origin) * MS
        b = a + r["mixed_ms"] * MS
        require(cursor <= a < b <= frames and not pcm[cursor:a].any(), uid)
        silent += a - cursor
        cursor = b
        y = pcm[a:b]
        require(
            y.any()
            and hashlib.sha256(y.tobytes()).hexdigest() == evidence[uid]["pcm_sha256"],
            uid,
        )
        require(len(r["jaw"]) == math.ceil(r["mixed_ms"] / 40), uid)
        blocks = np.pad(y.astype("float32") / 32768, (0, (-len(y)) % 960)).reshape(
            -1, 960
        )
        levels = np.rint((np.sqrt(np.mean(blocks**2, axis=1)) - 0.009) * 110).clip(
            0, 15
        )
        require(np.array_equal(levels, r["jaw"]), uid)
        if r["review"]:
            flags.append(uid)
        part_ids = r.get("parts", [uid])
        for n, part, take in zip(cast, part_ids, evidence[uid]["parts"], strict=True):
            expected = uid if len(cast) == 1 else f"{uid}-{n}"
            require(
                take["id"] == part == expected
                and take["voice"] == n
                and norm(take["text"]) == norm(t["text"]),
                uid,
            )
            require(sha(WORK / "takes" / f"{part}.wav") == take["sha256"], uid)
            cast_counts[n] += 1
            label = key(take)
            _, refs, prompt = voices[label]
            require(take["references"] == {s["id"]: s["sha256"] for s in refs}, uid)
            require(
                prompt["id"] == take["prompt"] == r.get("reference", take["prompt"]),
                uid,
            )
            for s in refs:
                require(
                    s["speaker"] == n
                    and norm(s["text"]) != norm(t["text"])
                    and s["line_id"] != uid.split("-c")[0],
                    uid,
                )
                if s["episode"] <= 10:
                    require(
                        n == "窦先生"
                        and ep == s["episode"] == 9
                        and not uid.startswith(f"ep9-s{s['scene']}-"),
                        uid,
                    )
                    require(s["end_ms"] <= r["start"] or s["start_ms"] >= r["end"], uid)
    require(not pcm[cursor:].any(), wav)
    silent += len(pcm) - cursor
    require(len(evidence) == len(lines) - modes["unsupported"], ep)
    result = {
        "episode": ep,
        "turns": len(lines),
        "modes": modes,
        "voices": cast_counts,
        "captions": modes["unsupported"],
        "review": len(flags),
        "peak": peak,
        "origin_ms": origin,
        "frames": frames,
        "rate": rate,
        "silent_samples": silent,
        "nonzero_gap_samples": 0,
        "overlaps": 0,
        "target_leaks": 0,
        "wav_sha256": sha(wav),
        "json_sha256": sha(wav.with_suffix(".json")),
        "cues_sha256": sha(cues / f"{ep}.json"),
        "evidence_sha256": sha(WORK / "evidence" / f"{ep}.json"),
    }
    dump(WORK / "checks" / f"{ep}.json", dict(**result, review_ids=flags))
    print(ep, modes, "review", len(flags), flush=True)
    return result


def report(results):
    require([r["episode"] for r in results] == list(EPISODES), "incomplete episodes")
    counts = sum(
        (collections.Counter(r["modes"]) for r in results), collections.Counter()
    )
    report = {
        "episodes": results,
        "turns": sum(r["turns"] for r in results),
        "counts": counts,
        "review": sum(r["review"] for r in results),
        "checks": [
            "24 kHz PCM16 mono",
            "ID, speaker, text and timestamps match reviewed turns",
            "each generated part and PCM span hashed",
            "no overlaps and digital silence in every gap",
            "25 Hz jaw frames derived from delivered PCM",
            "all normal references from Episodes 11–80",
            "窦先生 exception restricted to a different scene, line, time and text",
        ],
    }
    report["caption_ids"] = {
        ep: [
            r["id"]
            for r in json.loads((WORK / f"episode-{ep}-public.json").read_text())
            if r["source"] == "subtitle"
        ]
        for ep in EPISODES
    }
    similarity = WORK / "similarity.json"
    if similarity.is_file():
        test = json.loads(similarity.read_text())
        require(
            test["masters"]
            == {f"episode-{r['episode']}-public.wav": r["wav_sha256"] for r in results},
            "stale similarity check",
        )
        report["speaker_diagnostic"] = test["summary"]
    dump(WORK / "verification.json", report)
    files = [
        WORK / f"episode-{ep}-public.{ext}"
        for ep in EPISODES
        for ext in ("json", "wav")
    ] + [WORK / "verification.json"]
    (WORK / "SHA256SUMS").write_text("".join(f"{sha(p)}  {p.name}\n" for p in files))
    print("Final", counts, "SHA256SUMS", sha(WORK / "SHA256SUMS"))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--cues", required=True, type=Path)
    p.add_argument("--handoff", type=Path)
    p.add_argument(
        "--episodes", type=int, nargs="+", choices=EPISODES, default=EPISODES
    )
    args = p.parse_args()
    lines = lists(args.cues)
    voices, _ = banks()
    voices.update(load_guests())
    results = []
    for ep in args.episodes:
        if args.handoff:
            build(ep, lines[ep], voices, fitting(args.handoff))
        results.append(verify(ep, lines[ep], voices, args.cues))
    if len(results) == 4:
        report(results)
