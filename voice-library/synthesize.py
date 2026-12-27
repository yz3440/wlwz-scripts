"""Render series voices into an isolated output folder. Never load broadcast mix audio."""

import argparse
import collections
import contextlib
import json
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, HERE, RATE, dump, read_rows, sha
from profiles import read_clip, verify_source

OUT = HERE.parent / ".context/production"


def originals(handoff, ep):
    renders = handoff / "renders"
    path = renders / f"episode-{ep}-public.json"
    inputs = renders / ("inputs.json" if ep == 1 else f"inputs-{ep}.json")
    old = json.loads(path.read_text())
    plan = json.loads(inputs.read_text())
    for r, t in zip(old, plan["lines"], strict=True):
        if any(r[k] != t[k] for k in ["id", "speaker", "text", "start", "end"]) or r[
            "source"
        ] not in ("synthetic", "subtitle"):
            raise ValueError(f"changed release inputs {r['id']}")
    return old, plan


def get_profile(name, targets):
    summary = json.loads((DATA / "profiles.json").read_text())[name]
    folder = DATA / "characters" / name
    sources = read_rows(folder / "approved.jsonl")
    if (
        len(sources) < 5
        or len(sources) != summary["approved"]
        or sha(folder / "speaker.npy") != summary["embedding_sha256"]
    ):
        raise ValueError("incomplete speaker profile")
    verify_source(sources, name, targets)
    prompt = next(r for r in sources if r["id"] == summary["prompt"])
    # The early Episode 2 portrayal is much higher in pitch than most later
    # episodes. Keep the same speaker vector and take a brighter delivery cue.
    if name == "燕小六" and any(t["id"].startswith("ep2-") for t in targets):
        prompt = next(s for s in sources if s["id"] == "ep42-s3-l27-c126")
    return np.load(folder / "speaker.npy"), sources, prompt


@contextlib.contextmanager
def conditioned(model, vector):
    # MLX-Audio 0.6.13 accepts one ICL reference. Keep its codec prefix and
    # transcript, replacing only the ECAPA speaker token for this model instance.
    import mlx.core as mx

    value = mx.array(vector[None, :])
    calls = []

    def speaker_token(audio, sr=RATE):
        if sr != RATE or not audio.size:
            raise ValueError("bad speaker input")
        calls.append(audio.size)
        return value

    if "extract_speaker_embedding" in vars(model):
        raise ValueError("already conditioned")
    model.extract_speaker_embedding = speaker_token
    try:
        yield
        if not calls:
            raise RuntimeError("the installed model ignored the speaker embedding")
    finally:
        del model.extract_speaker_embedding


def batch(model, items, profile, seed):
    import mlx.core as mx

    vector, _, prompt = profile
    outputs = {}
    mx.random.seed(seed)
    with conditioned(model, vector):
        for result in model.batch_generate(
            texts=[r["text"] for r in items],
            ref_audio=mx.array(read_clip(prompt)),
            ref_text=prompt["text"],
            lang_code="chinese",
            temperature=0.68,
            max_tokens=210,
        ):
            wav = np.asarray(result.audio).reshape(-1)
            if (
                result.sample_rate != RATE
                or len(wav) < 2400
                or not np.isfinite(wav).all()
                or np.max(np.abs(wav)) < 0.002
            ):
                raise ValueError(f"bad result {result.sequence_idx}")
            outputs[result.sequence_idx] = wav
    if sorted(outputs) != list(range(len(items))):
        raise ValueError("missing MLX results")
    return [outputs[i] for i in range(len(items))]


def parts(r):
    if r["source"] == "subtitle":
        return []
    if "parts" not in r:
        return [r]
    return [dict(r, id=uid, speaker=uid.split("-")[-1]) for uid in r["parts"]]


def saved(out, row):
    return out / "takes" / f"{row['id']}.wav"


def jobs(handoff, episodes, include):
    profiles = json.loads((DATA / "profiles.json").read_text())
    active = {
        s
        for s, m in profiles.items()
        if m["approved"] and (not include or s in include)
    }
    for ep in episodes:
        lines, _ = originals(handoff, ep)
        grouped = collections.defaultdict(list)
        for r in lines:
            cast = parts(r)
            if all(part["speaker"] in active for part in cast):
                for part in cast:
                    grouped[part["speaker"]].append(part)
        yield ep, grouped


def render(model, handoff, episodes, out, batch_size, include):
    queue = list(jobs(handoff, episodes, include))
    total = sum(len(rows) for _, grouped in queue for rows in grouped.values())
    done = 0
    start = time.monotonic()
    (out / "takes").mkdir(parents=True, exist_ok=True)
    for ep, grouped in queue:
        for name, rows in grouped.items():
            profile = get_profile(name, rows)
            _, sources, prompt = profile
            rows.sort(key=lambda r: len(r["text"]))
            plan = {
                "episode": ep,
                "speaker": name,
                "prompt": prompt["id"],
                "profile": sha(DATA / "characters" / name / "speaker.npy"),
                "references": {s["id"]: s["sha256"] for s in sources},
                "batch": batch_size,
                "lines": [
                    {k: r[k] for k in ("id", "text", "start", "end")} for r in rows
                ],
            }
            snapshot = out / "plans" / f"{ep}-{name}.json"
            if snapshot.exists() and json.loads(snapshot.read_text()) != plan:
                raise ValueError(f"stale takes: {snapshot}")
            dump(snapshot, plan)
            for i in range(0, len(rows), batch_size):
                take = rows[i : i + batch_size]
                if all(saved(out, t).is_file() for t in take):
                    total -= len(take)
                    continue
                waves = batch(model, take, profile, 326 + take[0]["start"])
                for t, y in zip(take, waves, strict=True):
                    file = saved(out, t)
                    tmp = file.with_suffix(".partial.wav")
                    sf.write(tmp, y, RATE, subtype="PCM_16")
                    tmp.replace(file)
                done += len(take)
                seconds = time.monotonic() - start
                print(
                    ep,
                    name,
                    done,
                    total,
                    round(seconds, 1),
                    "seconds",
                    round(seconds * (total - done) / done / 60, 1),
                    "min remaining",
                    flush=True,
                )
        print("EPISODE READY", ep, flush=True)


def demo(model, handoff):
    folder = DATA / "demo"
    folder.mkdir(exist_ok=True)
    lines, _ = originals(handoff, 1)
    origin = lines[0]["start"]
    ab = []
    details = []
    for name in ("佟湘玉", "白展堂", "郭芙蓉"):
        line = next(
            r
            for r in lines
            if r["speaker"] == name
            and len(r["text"]) >= 12
            and r["mixed_ms"] > 2000
            and not r["review"]
        )
        path = handoff / "renders/episode-1-public.wav"
        old, sr = sf.read(
            path,
            start=(line["mix_start"] - origin) * 24,
            frames=line["mixed_ms"] * 24,
            dtype="float32",
        )
        if sr != RATE:
            raise ValueError(path)
        profile = get_profile(name, [line])
        (new,) = batch(model, [line], profile, 326 + line["start"])
        for label, wave in [("old", old), ("new", new)]:
            wave = wave * min(
                0.9 / np.max(np.abs(wave)), 0.085 / np.mean(wave**2) ** 0.5
            )
            sf.write(folder / f"{name}-{label}.wav", wave, RATE)
            ab.extend([wave, np.zeros(RATE // 2)])
        details.append(
            {
                "speaker": name,
                "id": line["id"],
                "text": line["text"],
                "old_reference": line["reference"],
                "new_references": [r["id"] for r in profile[1]],
                "prompt": profile[2]["id"],
                "old_seconds": len(old) / RATE,
                "new_seconds": len(new) / RATE,
            }
        )
        print(details[-1], flush=True)
    sf.write(folder / "comparison.wav", np.concatenate(ab), RATE)
    dump(folder / "comparison.json", details)


def guarded_single(model, handoff, out):
    # Replace BOTH halves of the old ep1-s25-l58 self-prompt pair and keep
    # the third turn in the same voice. Never mark a single clip as a profile.
    rows = [r for r in originals(handoff, 1)[0] if r["speaker"] == "小米"]
    source = next(
        s
        for s in read_rows(DATA / "characters/小米/screened.jsonl")
        if s["id"] == "ep76-s22-l19-c709" and s["margin"] >= 0.025
    )
    verify_source([source], "小米", rows)
    from profiles import encode

    vector = encode(model, read_clip(source))
    results = batch(model, rows, (vector, [source], source), 326 + rows[0]["start"])
    (out / "takes").mkdir(parents=True, exist_ok=True)
    for row, y in zip(rows, results, strict=True):
        sf.write(saved(out, row), y, RATE)
    dump(
        out / "plans/single-1-小米.json",
        {
            "prompt": source["id"],
            "references": {source["id"]: source["sha256"]},
            "lines": [{k: r[k] for k in ("id", "text", "start", "end")} for r in rows],
        },
    )


def main():
    from mlx_audio.tts.utils import load_model

    p = argparse.ArgumentParser()
    p.add_argument("--models", type=Path, required=True)
    p.add_argument("--handoff", type=Path)
    p.add_argument("--demo", action="store_true")
    p.add_argument("--guarded-single", action="store_true")
    p.add_argument("--episodes", nargs="+", type=int, choices=range(1, 7))
    p.add_argument("--include", nargs="+")
    p.add_argument("--out", type=Path, default=OUT)
    p.add_argument("--batch", type=int, default=40)
    p.add_argument("--speaker")
    p.add_argument("--text")
    args = p.parse_args()
    model = load_model(str(args.models / "qwen"))
    if args.demo:
        demo(model, args.handoff)
    if args.guarded_single:
        guarded_single(model, args.handoff, args.out)
    if args.episodes:
        render(model, args.handoff, args.episodes, args.out, args.batch, args.include)
    if args.speaker and args.text:
        line = {"id": "new", "text": args.text}
        profile = get_profile(args.speaker, [line])
        (y,) = batch(model, [line], profile, 326)
        args.out.mkdir(exist_ok=True, parents=True)
        sf.write(args.out / "preview.wav", y, RATE)


if __name__ == "__main__":
    main()
