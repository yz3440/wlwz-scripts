"""Render the next four episodes from isolated, out-of-episode voice banks."""

import argparse
import collections
import json
import re
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from corpus import DATA, HERE, RATE, dump, norm, read_rows, sha
from profiles import (
    aggregate,
    alignment_check,
    diverse,
    encode,
    read_clip,
    score_rows,
    verify_source,
)
from synthesize import batch

WORK = HERE.parent / ".context" / "ten"
EPISODES = range(7, 11)
SCHOOL = {
    "闫妮": "佟湘玉",
    "沙溢": "白展堂",
    "喻恩泰": "吕秀才",
    "姜超": "李大嘴",
    "姚晨": "郭芙蓉",
}
PROMPTS = {
    "佟湘玉": "ep80-s8-l102-c229",
    "白展堂": "ep33-s16-l18-c593",
    "李大嘴": "ep69-s17-l19-c719",
    "郭芙蓉": "ep49-s18-l16-c884",
    "莫小贝": "ep38-s22-l12-c738",
    "吕秀才": "ep29-s9-l33-c476",
    "燕小六": "ep42-s3-l27-c126",
    "邢育森": "ep14-s8-l1-c331",
    "小米": "ep76-s22-l19-c709",
}

# Each exception is an attributed solo card with a separately checked speech
# alignment. 窦先生 only appears in Ep9. Never encode his target scene itself.
GUESTS = {
    "姬无命": "ep29-s6-l17-c323",
    "窦先生:7": "ep9-s9-l7-c434",
    "窦先生:other": "ep9-s7-l7-c360",
}


def key(t):
    if t["voice"] == "窦先生":
        return "窦先生:7" if t["id"].startswith("ep9-s7-") else "窦先生:other"
    return t["voice"]


def guest_check(source, t):
    if source["speaker"] != t["voice"] or GUESTS[key(t)] != source["id"]:
        raise ValueError("guest identity")
    if (
        source["line_id"] == t["id"].split("-c")[0]
        or norm(source["text"]) == norm(t["text"])
        or norm(source["script"]) == norm(t["text"])
    ):
        raise ValueError("guest text or script leakage")
    if source["episode"] in EPISODES and (
        t["voice"] != "窦先生"
        or not t["id"].startswith("ep9-")
        or t["id"].startswith(f"ep9-s{source['scene']}-")
        or t["end"] > source["start_ms"]
        and t["start"] < source["end_ms"]
    ):
        raise ValueError("guest scene or time leakage")


def screen_guests(models):
    from mlx_audio.stt.utils import load_model
    from mlx_audio.tts.utils import load_model as load_tts

    aligner = load_model(str(models / "align"))
    examples = {}
    for k, uid in GUESTS.items():
        n = k.split(":")[0]
        r = next(
            t
            for t in read_rows(DATA / "characters" / n / "inventory.jsonl")
            if t["id"] == uid
        )
        alignment_check(aligner, [r])
        if (
            r["kind"] != "solo"
            or set(r["flags"]) - {"length", "edge"}
            or r["db90"] - r["edge_db"] < 12
            or r["coverage"] < 1
            or r["end_ms"] - r["start_ms"] < 1500
            or r["alignment"]["flags"]
            or n == "姬无命"
            and not independent(r, banned())
        ):
            raise ValueError(uid)
        examples[k] = r
    del aligner
    tts = load_tts(str(models / "qwen"))
    vectors = {k: encode(tts, read_clip(r)) for k, r in examples.items()}
    dump(WORK / "guests.json", examples)
    np.savez(WORK / "guests.npz", **vectors)


def load_guests():
    sources = json.loads((WORK / "guests.json").read_text())
    vectors = dict(np.load(WORK / "guests.npz"))
    return {k: (vectors[k], [r], r) for k, r in sources.items()}


def baseline(ep):
    return [
        {
            "id": r["id"],
            "speaker": r["speaker"],
            "text": r["text"],
            "start": r["cues"][0]["start"],
            "end": r["cues"][-1]["end"],
        }
        for r in read_rows(DATA / "episodes" / f"{ep}.jsonl")
    ]


def banned():
    texts = set()
    for ep in EPISODES:
        for r in read_rows(DATA / "episodes" / f"{ep}.jsonl"):
            texts.update(
                norm(x)
                for x in [r["text"], r["script"], *(c["text"] for c in r["cues"])]
            )
    return texts


def independent(r, texts):
    return (
        r["episode"] > 10
        and norm(r["text"]) not in texts
        and norm(r["script"]) not in texts
    )


def banks():
    # Refit the centering vector, competing centroids and all speaker tokens.
    # Even indirect statistics exclude the four production episodes.
    texts = banned()
    rows = [r for r in read_rows(DATA / "alignment.jsonl") if independent(r, texts)]
    keys = {r["id"] for r in rows}
    vectors = {
        k: v for k, v in dict(np.load(DATA / "vectors.npz")).items() if k in keys
    }
    sources, center = score_rows(rows, vectors)
    result = {}
    for name, uid in PROMPTS.items():
        selected = diverse(sources[name])
        if not selected:
            raise ValueError(f"no eligible sources: {name}")
        if len(selected) < 5:
            selected = selected[:1]
        verify_source(selected, name, [])
        if any(sha(DATA / r["audio"]) != r["sha256"] for r in selected):
            raise ValueError(name)
        representative = next((r for r in selected if r["id"] == uid), selected[0])
        vector = aggregate(np.stack([vectors[r["id"]] for r in selected]))
        result[name] = (vector, selected, representative)
    return result, center


def resolve(row):
    label = row["speaker"]
    if "cast" in row:
        return [SCHOOL.get(n, n) for n in row["cast"]]
    if label == "吕白李":
        return ["吕秀才", "白展堂", "李大嘴"]
    return [SCHOOL.get(n, n) for n in label.split("、")] if label else []


def jobs(lines, voices):
    groups = collections.defaultdict(list)
    for r in lines:
        cast = resolve(r)
        if not cast or not all(key(dict(r, voice=n)) in voices for n in cast):
            continue
        if len(cast) != len(set(cast)):
            raise ValueError(r["id"])
        for n in cast:
            uid = r["id"] if len(cast) == 1 else f"{r['id']}-{n}"
            member = dict(r, id=uid, voice=n, text=r.get("spoken", r["text"]))
            groups[key(member)].append(member)
    return groups


def save_take(item, voice, seed, wave):
    file = WORK / "takes" / f"{item['id']}.wav"
    tmp = file.with_suffix(".part.wav")
    sf.write(tmp, wave, RATE, subtype="PCM_16")
    tmp.replace(file)
    dump(
        file.with_suffix(".json"),
        dict(**identity(item, voice), seed=seed, sha256=sha(file)),
    )


def identity(item, voice):
    _, sources, prompt = voice
    return {
        "id": item["id"],
        "text": item["text"],
        "voice": item["voice"],
        "start": item["start"],
        "end": item["end"],
        "references": {s["id"]: s["sha256"] for s in sources},
        "prompt": prompt["id"],
    }


def valid(item, voice):
    file = WORK / "takes" / f"{item['id']}.wav"
    if not file.is_file() or not file.with_suffix(".json").is_file():
        return False
    prior = json.loads(file.with_suffix(".json").read_text())
    return all(prior.get(k) == v for k, v in identity(item, voice).items()) and prior[
        "sha256"
    ] == sha(file)


def lists(folder=None):
    if not folder:
        return {ep: baseline(ep) for ep in EPISODES}
    reviewed = {ep: json.loads((folder / f"{ep}.json").read_text()) for ep in EPISODES}
    for ep, rows in reviewed.items():
        for t, r in zip(rows, baseline(ep), strict=True):
            if (
                not re.fullmatch(rf"ep{ep}-s\d+-[lu]\d+-c\d+", t["id"])
                or t["id"].split("-c")[-1] != r["id"].split("-c")[-1]
                or t["start"] != r["start"]
                or t["end"] != r["end"]
                or norm(t["text"]) != norm(r["text"])
                or "-unknown-" not in r["id"]
                and t["id"] != r["id"]
            ):
                raise ValueError(f"changed card {t['id']}")
            t["spoken"] = r["text"]
    return reviewed


def render(args):
    from mlx_audio.tts.utils import load_model

    voices, _ = banks()
    (WORK / "takes").mkdir(exist_ok=True, parents=True)
    if args.screen_guests:
        screen_guests(args.models)
    if (WORK / "guests.json").is_file():
        voices.update(load_guests())
    lines = lists(args.cues)
    tasks = []
    for ep in args.episodes:
        original_ids = {
            item["id"]
            for group in jobs(baseline(ep), voices).values()
            for item in group
        }
        for name, items in jobs(lines[ep], voices).items():
            if args.include and name not in args.include:
                continue
            if args.additions:
                items = [item for item in items if item["id"] not in original_ids]
            if name in GUESTS:
                for item in items:
                    guest_check(voices[name][2], item)
            else:
                verify_source(voices[name][1], name, items)
            items = sorted(
                [i for i in items if not valid(i, voices[name])],
                key=lambda i: len(i["text"]),
            )
            for offset in range(0, len(items), args.batch):
                tasks.append((ep, name, items[offset : offset + args.batch]))
    total = sum(len(items) for _, _, items in tasks)
    print(
        "voices",
        [(name, len(s), p["id"]) for name, (_, s, p) in voices.items()],
        "parts",
        total,
        flush=True,
    )
    if not total:
        return
    model = load_model(str(args.models / "qwen"))
    done = 0
    start = time.monotonic()
    for ep, name, items in tasks:
        seed = 326 + items[0]["start"]
        waves = batch(model, items, voices[name], seed)
        for t, y in zip(items, waves, strict=True):
            save_take(t, voices[name], seed, y)
        done += len(items)
        elapsed = time.monotonic() - start
        print(
            ep,
            name,
            done,
            total,
            round(elapsed, 1),
            round(elapsed * (total - done) / done / 60, 1),
            "minutes remaining",
            flush=True,
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--models", type=Path, required=True)
    p.add_argument("--cues", type=Path)
    p.add_argument("--screen-guests", action="store_true")
    p.add_argument(
        "--additions",
        action="store_true",
        help="Render only reviewed additions to an in-progress baseline",
    )
    p.add_argument("--include", nargs="+")
    p.add_argument(
        "--episodes", nargs="+", type=int, choices=EPISODES, default=EPISODES
    )
    p.add_argument("--batch", type=int, default=36)
    render(p.parse_args())
