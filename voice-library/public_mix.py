"""Fit new takes onto the prior public clock. No source audio is ever mixed."""

import argparse
import collections
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, MS, RATE, dump, read_rows, sha
from profiles import verify_source
from synthesize import OUT, get_profile, originals, parts, saved


def fitting(handoff):
    # Use the production implementation of tail trimming, tempo and fades.
    spec = importlib.util.spec_from_file_location(
        "prior_fit", handoff / "synthesize.py"
    )
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(handoff))
    try:
        spec.loader.exec_module(module)
    finally:
        sys.path.pop(0)
    return module.fit


def reduce_pauses(y, available):
    if len(y) <= available * 1.15:
        return y
    step = 10 * MS
    levels = np.max(np.abs(np.pad(y, (0, (-len(y)) % step)).reshape(-1, step)), axis=1)
    quiet = levels < max(0.001, levels.max() * 0.04)
    chunks = []
    cursor = 0
    for a, b in np.flatnonzero(np.diff(np.r_[False, quiet, False])).reshape(-1, 2):
        if b - a > 21:
            chunks.append(y[cursor : (a + 7) * step])
            cursor = (b - 7) * step
    chunks.append(y[cursor:])
    return np.concatenate(chunks)


def jaw(samples):
    frames = np.pad(samples, (0, (-len(samples)) % (40 * MS))).reshape(-1, 40 * MS)
    rms = np.mean((frames.astype("float32") / 32768) ** 2, axis=1) ** 0.5
    return np.clip(np.round((rms - 0.009) * 110), 0, 15).astype(int).tolist()


def allowed_old(clip, item):
    if clip["speaker"] != item["speaker"]:
        return False
    if clip["line_id"] == item["id"].split("-c")[0]:
        return False
    if item["id"].startswith(f"ep{clip['episode']}-"):
        return clip["end_ms"] <= item["start"] or clip["start_ms"] >= item["end"]
    return True


def previous_references(row, plan, clips):
    ids = []
    for item in parts(row):
        name = item["speaker"]
        if name in plan["references"]:
            uid = plan["references"][name]["id"]
        else:
            local = plan["local"][name]
            uid = row.get("reference") or next(
                (v for v in local if allowed_old(clips[v], item)), None
            )
            if uid not in local:
                return None
        if "reference" in row and uid != row["reference"]:
            raise ValueError(f"changed old prompt: {row['id']}")
        if uid not in clips or not allowed_old(clips[uid], item):
            return None
        ids.append(uid)
    return ids


def ready_plans(out, ep, rows):
    profiles = json.loads((DATA / "profiles.json").read_text())
    expected = collections.defaultdict(list)
    for row in rows:
        cast = parts(row)
        if all(
            profiles.get(member["speaker"], {}).get("approved")
            or (ep == 1 and member["speaker"] == "小米")
            for member in cast
        ):
            for member in cast:
                expected[member["speaker"]].append(member)
    lookup = {}
    for name, items in expected.items():
        single = name == "小米"
        prefix = "single-" if single else ""
        path = out / "plans" / f"{prefix}{ep}-{name}.json"
        plan = json.loads(path.read_text())
        if single:
            candidates = read_rows(DATA / "characters" / name / "screened.jsonl")
            sources = [
                next(
                    r
                    for r in candidates
                    if r["id"] == plan["prompt"] and r["margin"] >= 0.025
                )
            ]
            verify_source(sources, name, items)
        else:
            _, sources, prompt = get_profile(name, items)
            if (
                plan["prompt"] != prompt["id"]
                or plan["profile"] != profiles[name]["embedding_sha256"]
            ):
                raise ValueError("profile mismatch")
        if plan["references"] != {s["id"]: s["sha256"] for s in sources}:
            raise ValueError("reference change")
        for s in sources:
            if sha(DATA / s["audio"]) != s["sha256"]:
                raise ValueError("source changed")
        want = {
            i["id"]: {k: i[k] for k in ("id", "text", "start", "end")} for i in items
        }
        if want != {line["id"]: line for line in plan["lines"]}:
            raise ValueError(f"changed takes {name}")
        for item in items:
            path = saved(out, item)
            lookup[item["id"]] = {
                "prompt": plan["prompt"],
                "sha256": sha(path),
                "mode": "guarded_single" if single else "aggregate",
                "references": list(plan["references"]),
            }
    return lookup


def generate_mix(out, fit, cast, available):
    waves = []
    for item in cast:
        samples, sr = sf.read(saved(out, item), dtype="float32")
        if (
            sr != RATE
            or samples.ndim != 1
            or not np.isfinite(samples).all()
            or np.max(np.abs(samples)) < 0.002
        ):
            raise ValueError(item["id"])
        waves.append(samples)
    if len(waves) == 1:
        return waves[0]
    chorus = np.zeros(available * MS, dtype="float32")
    for i, y in enumerate(waves):
        delay = i * 25 * MS
        voice = fit(y, (len(chorus) - delay) / RATE)
        chorus[delay : delay + len(voice)] += voice / len(waves)
    return chorus


def build(ep, out, handoff, legacy):
    fit = fitting(handoff)
    lines, plan = originals(handoff, ep)
    clips = {r["id"]: r for p in legacy.glob("*/manifest.jsonl") for r in read_rows(p)}
    lookup = ready_plans(out, ep, lines)
    origin, end = lines[0]["start"], lines[-1]["end"] + 1500
    stem = f"episode-{ep}-public"
    old_path = handoff / "renders" / f"{stem}.wav"
    prior, rate = sf.read(old_path, dtype="int16")
    if rate != RATE or prior.shape != ((end - origin) * MS,):
        raise ValueError("wrong public master")
    result = np.zeros_like(prior)
    previous_end = origin
    audit = []
    mixed = []
    for index, row in enumerate(lines):
        uid = row["id"]
        cast = parts(row)
        if not cast:
            if row["mixed_ms"] != 0:
                raise ValueError(uid)
            mixed.append(dict(row, mode="subtitle"))
            audit.append({"id": uid, "mode": "subtitle"})
            continue
        allowed = previous_references(row, plan, clips)
        old = bool(allowed)
        start = row["start"]
        nxt = lines[index + 1] if index + 1 < len(lines) else None
        stop = min(nxt["start"] - 22 if nxt else end, row["end"] + 680)
        opening = uid.startswith("ep1-s1-")
        if opening:
            stop = min(row["end"] + 240, nxt["start"] - 28, 115000)
        if nxt:
            stop = min(stop, nxt["mix_start"] - 1)
        details = {"id": uid}
        mode = "retained"
        r = dict(row)
        if old and any(m["speaker"] in ("吕秀才", "燕小六") for m in cast):
            # The alternate prompt test still confused this voice with another
            # role. Keep the verified synthetic mix, including inseparable groups.
            details["speaker_fallback"] = True
        elif all(m["id"] in lookup for m in cast):
            y = generate_mix(out, fit, cast, stop - start)
            raw_ms = round(len(y) / MS)
            if not opening:
                y = reduce_pauses(y, (stop - start) * MS)
                if len(y) > (stop - start) * MS * 1.3:
                    start = min(start, max(start - 160, previous_end + 35))
            available = stop - start
            review = len(y) > available * MS * 1.55 or len(y) < 0.32 * RATE
            if (
                old
                and cast[0]["speaker"] != "小米"
                and (len(y) > available * MS * 2.1 or (review and not row["review"]))
            ):
                details["timing_fallback"] = True
            else:
                wave = fit(y, available / 1000)
                # Public times have integral milliseconds. Store precisely that
                # many PCM frames so even sub-millisecond gaps are truly silent.
                size = min(available, round(len(wave) / MS)) * MS
                samples = np.rint(
                    np.pad(wave[:size], (0, max(0, size - len(wave)))) * 32767
                ).astype("int16")
                details["parts"] = {m["id"]: lookup[m["id"]] for m in cast}
                mode = lookup[cast[0]["id"]]["mode"]
                r.update(
                    mix_start=start,
                    raw_ms=raw_ms,
                    mixed_ms=size // MS,
                    review=bool(review),
                )
                if len(cast) == 1:
                    r["reference"] = lookup[cast[0]["id"]]["prompt"]
        if mode == "retained":
            if not old:
                raise ValueError(f"unsafe retained reference for {uid}")
            details["references"] = allowed
            start = r["mix_start"]
            a = (start - origin) * MS
            samples = prior[a : a + r["mixed_ms"] * MS]
        finish = start + r["mixed_ms"]
        if start < previous_end or finish > end or not np.any(samples):
            raise ValueError((uid, start, previous_end, finish))
        result[(start - origin) * MS : (finish - origin) * MS] = samples
        previous_end = finish
        r.update(jaw=jaw(samples), mode=mode)
        mixed.append(r)
        audit.append(
            dict(
                **details,
                mode=mode,
                pcm_sha256=hashlib.sha256(samples.tobytes()).hexdigest(),
            )
        )
    dump(out / "evidence" / f"{ep}.json", {"old_sha256": sha(old_path), "rows": audit})
    sf.write(out / f"{stem}.wav", result, RATE, subtype="PCM_16")
    dump(out / f"{stem}.json", mixed)
    print(ep, collections.Counter(r["mode"] for r in mixed), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--handoff", type=Path, required=True)
    p.add_argument("--legacy-data", type=Path, required=True)
    p.add_argument("--out", type=Path, default=OUT)
    p.add_argument(
        "--episodes", nargs="+", type=int, choices=range(1, 7), required=True
    )
    args = p.parse_args()
    for ep in args.episodes:
        build(ep, args.out, args.handoff, args.legacy_data)
