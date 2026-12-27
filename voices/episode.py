"""Resumable full-episode dub. Group prompts by speaker and length for MLX."""

import argparse
import json
import os
from collections import defaultdict

import numpy as np
import soundfile as sf
from dataset import EPISODES, read_cues, turns
from synthesize import HERE, RATE, RENDERS, reference, utterances

DATA = HERE / "data"
EP = int(os.environ.get("WLWZ_EPISODE", "1"))
if EP not in range(1, 7):
    raise ValueError("Expected episode 1–6")
TAKES = RENDERS / f"episode-{EP}"
REFS = json.loads((HERE / "references.json").read_text())
if EP == 2:
    # Swap both Episode 2 prompts for recordings from other episodes.
    for name, uid in [("佟湘玉", "ep3-s2-l26-c126"), ("邢育森", "ep5-s19-l5-c808")]:
        candidates = (DATA / name / "candidates.jsonl").read_text().splitlines()
        take = next(r for r in map(json.loads, candidates) if r["id"] == uid)
        REFS[name] = {"id": uid, "text": take["text"], "audio": take["audio"]}

# These two roles have no other episode in this snapshot. Never use a target
# line as its own prompt. Keep these exceptions out of the source manifests.
LOCAL = {
    "小青": ["ep1-s11-l2-c139", "ep1-s5-l5-c78"],
    "小米": ["ep1-s25-l58-c421", "ep1-s25-l58-c422"],
}


if EP == 2:
    LOCAL = {"燕小六": ["ep2-s19-l29-c905", "ep2-s16-l15-c734"]}


def source_clips():
    for path in sorted(DATA.glob("*/manifest.jsonl")):
        yield from map(json.loads, path.read_text().splitlines())


def episode_cues():
    folder = EPISODES / str(EP)
    pair = next(
        p for p in (folder / "clean_match", folder / "clean-match") if p.is_dir()
    )
    return read_cues(pair, combine_duplicates=True)


def cast_prompts():
    # The clip library predates the latest cards. Identify clips by speaker and
    # source time, never by a renumbered subtitle index alone.
    names = {name for c in episode_cues() for name in c["speaker"].split("、")}
    refs, local, clips = {}, {}, defaultdict(list)
    for c in source_clips():
        if c["episode"] != 1 and (DATA / c["audio"]).is_file():
            clips[c["speaker"]].append(c)
    for name in sorted(names):
        if name in REFS and not REFS[name]["id"].startswith(f"ep{EP}-"):
            refs[name] = REFS[name]
            continue
        ranked = sorted(clips[name], key=lambda c: (bool(c["flags"]), -c["rank"]))
        cross = next((r for r in ranked if r["episode"] != EP), None)
        if cross:
            refs[name] = {k: cross[k] for k in ("id", "audio", "text")}
        elif ranked:
            first = ranked[0]
            other = next(
                (
                    r
                    for r in ranked
                    if r["line_id"] != first["line_id"]
                    and abs(r["start_ms"] - first["start_ms"]) > 1500
                ),
                None,
            )
            if other:
                local[name] = [first["id"], other["id"]]
    return refs, local


if EP >= 3:
    REFS, LOCAL = cast_prompts()
    selected = {uid for values in LOCAL.values() for uid in values}
    PROMPTS = {c["id"]: c for c in source_clips() if c["id"] in selected}


def rows():
    single = {}
    for path in DATA.glob("*/manifest.jsonl"):
        for row in map(json.loads, path.read_text().splitlines()):
            if row["episode"] == EP:
                single[row["id"]] = row
    opening = {r["id"]: r for r in utterances()} if EP == 1 else {}
    for group in turns(episode_cues()):
        c = group[0]
        uid = f"{c['line_id']}-c{c['index']}"
        row = single.get(uid)
        if row and (
            row["speaker"] != c["speaker"]
            or [(q["start"], q["text"]) for q in row["cues"]]
            != [(q["start"], q["text"]) for q in group]
        ):
            row = None
        item = {
            "id": uid,
            "speaker": c["speaker"],
            "start": c["start"],
            "end": group[-1]["end"],
            "text": row["text"] if row else "，".join(q["text"] for q in group),
        }
        yield opening.get(uid, item)


def prompts(lines):
    sources = {}
    for name, r in REFS.items():
        if r["id"].startswith(f"ep{EP}-"):
            raise ValueError("Reference from target episode")
        if "audio" in r:
            path = str(DATA / r["audio"])
        else:
            path = reference(name, r)
        sources[name] = (path, r["text"])
    for name, ids in LOCAL.items():
        for uid in ids:
            row = (
                PROMPTS[uid]
                if EP >= 3
                else next(r for r in lines if r["id"] == uid and r["speaker"] == name)
            )
            sources[uid] = (str(DATA / name / "wav" / (uid + ".wav")), row["text"])
    return sources


def key(row):
    name = row["speaker"]
    if name in LOCAL:
        if EP >= 3:
            return next(
                uid
                for uid in LOCAL[name]
                if not row["id"].startswith(PROMPTS[uid]["line_id"] + "-c")
                and (
                    row["end"] <= PROMPTS[uid]["start_ms"]
                    or row["start"] >= PROMPTS[uid]["end_ms"]
                )
            )
        return next(uid for uid in LOCAL[name] if uid != row["id"])
    return name


def dest(row):
    return (RENDERS if row["id"].startswith("ep1-s1-") else TAKES) / (
        row["id"] + ".wav"
    )


def save_inputs(lines):
    """Protect resumption against changed cue IDs, transcript, or prompt choices."""
    path = RENDERS / ("inputs.json" if EP == 1 else f"inputs-{EP}.json")
    inputs = {
        "lines": lines,
        "references": REFS,
        "local": LOCAL,
    }
    if path.exists():
        if json.loads(path.read_text()) != inputs:
            raise ValueError(
                "Dub inputs changed. Move voices/renders aside and regenerate the takes."
            )
    else:
        RENDERS.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(inputs, ensure_ascii=False, indent=2))


# The public edit layers individual synthesized voices on group cards.
# 王公子 has no independent reference in this snapshot.
def parts(row):
    name = row["speaker"]
    if name == "王公子":
        return []
    if name == "众人":
        cast = ["吕秀才", "李大嘴", "白展堂"]
        if row["id"].startswith("ep1-s20-l36-"):
            cast = ["吕秀才", "李大嘴", "莫小贝"]
    else:
        cast = name.split("、")
    if EP >= 3 and any(n not in LOCAL and n not in REFS for n in cast):
        return []
    if len(cast) == 1:
        return [row]
    return [{**row, "speaker": role, "id": row["id"] + "-" + role} for role in cast]


def generate(lines, batch_size, redo, seed, speaker_filter, ensemble=False):
    import mlx.core as mx
    from mlx_audio.tts.utils import load_model

    save_inputs(lines)
    TAKES.mkdir(parents=True, exist_ok=True)
    sources = prompts(lines)
    if ensemble:
        lines = [p for r in lines for p in parts(r) if p["id"] != r["id"]]
    unknown = set(redo) - {r["id"] for r in lines if key(r) in sources}
    if unknown:
        raise ValueError(f"Unknown or original-only take IDs {unknown}")
    grouped = defaultdict(list)
    for r in lines:
        if speaker_filter and r["speaker"] != speaker_filter:
            continue
        if key(r) in sources and (r["id"] in redo or not dest(r).exists()):
            grouped[key(r)].append(r)
    total = sum(map(len, grouped.values()))
    if not total:
        print("All expected takes exist")
        return
    model = load_model(str(HERE / "models" / "qwen"))
    done = 0
    for speaker, items in grouped.items():
        path, text = sources[speaker]
        items.sort(key=lambda r: len(r["text"]))
        for start in range(0, len(items), batch_size):
            batch = items[start : start + batch_size]
            mx.random.seed(seed + batch[0]["start"])
            results = model.batch_generate(
                texts=[r["text"] for r in batch],
                ref_audio=path,
                ref_text=text,
                lang_code="chinese",
                temperature=0.68,
                max_tokens=210,
            )
            for result in results:
                row = batch[result.sequence_idx]
                audio = np.asarray(result.audio).reshape(-1)
                if (
                    result.sample_rate != RATE
                    or not np.isfinite(audio).all()
                    or len(audio) < 2400
                ):
                    raise ValueError(row)
                tmp = dest(row).with_suffix(".part.wav")
                sf.write(tmp, audio, RATE)
                tmp.replace(dest(row))
                done += 1
            print(done, total, speaker, batch[0]["id"], len(batch), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--redo", nargs="+", default=[])
    p.add_argument("--seed", type=int, default=326)
    p.add_argument("--speaker")
    p.add_argument("--ensemble", action="store_true")
    args = p.parse_args()
    generate(
        list(rows()), args.batch, args.redo, args.seed, args.speaker, args.ensemble
    )
