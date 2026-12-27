"""Build the local series inventory. Originals are always read-only."""

import argparse
import collections
import concurrent.futures
import difflib
import hashlib
import itertools
import json
import re
import subprocess
from pathlib import Path

import numpy as np
import pysrt
import soundfile as sf

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
RATE = 24000
MS = RATE // 1000
HELD_OUT = range(1, 7)
TAG = re.compile(r"(.*) \[(ep(\d+)-s(\d+)-l(\d+))\]")
UNSAFE = re.compile(
    "唱|音乐|插曲|旁白|画外|内心|伴奏|合声|同声|模仿|口技|扮演|学猫|外语|读作|齐声|呐喊|齐喊|齐说|吼|尖叫|大叫|大喊|哭|笑声|醉|合说|英文|回放|回忆|闪回|配音|口型|口形"
)
GENERIC = re.compile(
    "食客|客人|山贼|乞丐|盗贼|黑衣人|白衣人|路人|观众|游客|家丁|丫[头环]|客串|村民|蒙面人|粉丝|卖.*者|公关|小贩|老人|导游|王公子"
)


def norm(t):
    return re.sub(r"\W", "", t).lower()


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")
    tmp.replace(path)


def rows_to(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w") as file:
        for row in rows:
            print(json.dumps(row, ensure_ascii=False), file=file)


def sha(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def role(name):
    name = "".join(name.split())
    if not name or name in ("怪声", "吕白李", "观众") or re.search("[、，,众]", name):
        return "unknown_or_group"
    if GENERIC.search(name):
        return "unresolved_role"
    if not re.fullmatch(r"\w+", name):
        raise ValueError(name)
    return "solo"


def script_lines(script):
    index = {}
    for scene in script["scenes"]:
        action = scene.get("rawDescription", "")
        for item in scene.get("performances", []):
            if item["type"] != "dialog":
                action = item.get("description", "")
                continue
            directions = []
            for part in item["performances"]:
                if part["type"] != "line":
                    directions.append(part.get("description", ""))
                    continue
                line = part["lineId"]
                if line in index:
                    raise ValueError(f"duplicate script id {line}")
                index[line] = {
                    "raw_speaker": item["speaker"],
                    "script": part["line"],
                    "directions": directions,
                    "action": action,
                    "scene": scene["sceneNumber"],
                }
                directions = []
            action = ""
    return index


def read_cards(ep, folder, plain):
    lines = script_lines(json.loads((folder / "script_w_id.json").read_text()))
    srt = pysrt.open(folder / "subtitles_with_id.srt")
    previous = None
    cards = []
    for i, (card, original) in enumerate(zip(srt, pysrt.open(plain), strict=True), 1):
        m = TAG.fullmatch(card.text)
        text = m[1] if m else card.text
        if (
            (card.index, card.start, card.end, text)
            != (i, original.start, original.end, original.text)
            or card.start >= card.end
            or original.index != i
        ):
            raise ValueError(f"SRT parity or timing error ep{ep} c{i}")
        flags = []
        if m and (int(m[3]) != ep or m[2] not in lines):
            raise ValueError(f"unresolved {m[2]}")
        if not m:
            flags.append("untagged")
        else:
            order = (int(m[4]), int(m[5]))
            if previous and previous[0] > order:
                flags.append("order")
                previous[1].append("order")
            previous = (order, flags)
        if cards and cards[-1]["end"] > card.start.ordinal:
            flags.append("overlap")
            cards[-1]["flags"].append("overlap")
        cards.append(
            {
                "index": i,
                "start": card.start.ordinal,
                "end": card.end.ordinal,
                "text": text,
                "line_id": m[2] if m else None,
                "flags": flags,
            }
        )
    return cards, lines


def turns(cards):
    group = []
    for c in cards:
        if group and (
            not c["line_id"]
            or c["line_id"] != group[-1]["line_id"]
            or c["start"] - group[-1]["end"] > 450
            or c["end"] - group[0]["start"] > 11500
        ):
            yield group
            group = []
        group.append(c)
    if group:
        yield group


def energy(pcm):
    n = 10 * MS
    frames = pcm[: len(pcm) // n * n].reshape(-1, n).astype("float32")
    return 10 * np.log10((1 + np.mean(frames**2, axis=1)) / 32768**2)


def valley(db, left, right, center):
    # Each cut stays on its own side of the space between two subtitle cards.
    a, b = max(2, (left + 9) // 10), min(len(db) - 2, right // 10)
    if a >= b:
        return int(np.clip(center, left, max(left, right)))
    window = db[a - 2 : b + 2]
    scores = np.maximum.reduce(
        [window[i : i + b - a] for i in range(4)]
    ) + 0.19 * np.abs(np.arange(a, b) - center / 10)
    return int(a + np.argmin(scores)) * 10


def measure(samples, text):
    seconds = len(samples) / RATE
    db = energy(samples)
    flags = []
    if len(db) < 6:
        return {"rank": -100, "flags": ["short"]}
    p10, p90 = np.percentile(db, [10, 90])
    edge = max(db[:3].max(), db[-3:].max())
    length = len(norm(text))
    if not 2.15 <= seconds <= 8.5:
        flags.append("length")
    if length < 8 or not 2.3 <= length / seconds <= 6.8:
        flags.append("rate")
    if p90 < -32:
        flags.append("quiet")
    if edge > min(p90 - 14, -38):
        flags.append("edge")
    if p10 > -41 or p90 - p10 < 20:
        flags.append("noise_bed")
    if np.mean(abs(samples.astype("int32")) >= 32766) > 0.0001:
        flags.append("clipping")
    if (
        max(
            (sum(1 for _ in g) for k, g in itertools.groupby(db < p90 - 24) if k),
            default=0,
        )
        > 72
    ):
        flags.append("long_gap")
    rank = (
        min(38, p90 - p10)
        + min(33, p90 - edge)
        - abs(seconds - 4) * 4
        - abs(length / seconds - 4.5) * 2
    )
    return {
        "rank": round(float(rank), 2),
        "flags": flags,
        "db10": round(float(p10), 2),
        "db90": round(float(p90), 2),
        "edge_db": round(float(edge), 2),
    }


def process(job):
    root, ep = job
    base = root / "content-output/episodes" / str(ep)
    (folder,) = base.glob("clean?match")
    media = root / f"video/episode-{ep}.webm"
    cards, lines = read_cards(ep, folder, base / "subtitles.srt")
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-i",
            str(media),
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
    pcm = np.frombuffer(raw, dtype="<i2")
    duration = len(pcm) // MS
    if duration < cards[-1]["end"]:
        raise ValueError(media)
    db = energy(pcm)
    rows = []
    for group in turns(cards):
        first, last = group[0], group[-1]
        line = first["line_id"]
        item = lines.get(
            line,
            {
                "raw_speaker": "",
                "script": "",
                "directions": [],
                "scene": None,
                "action": "",
            },
        )
        name = "".join(item["raw_speaker"].split())
        status = role(name)
        uid = (line or f"ep{ep}-unknown") + f"-c{first['index']}"
        text = "，".join(c["text"].replace(" ", "，") for c in group)
        flags = list({flag for c in group for flag in c["flags"]})
        if status != "solo":
            flags.append(status)
        if UNSAFE.search(" ".join([item["action"], *item["directions"]])):
            flags.append("performance")
        plain = norm(text)
        script = norm(item["script"])
        matches = sum(
            s.size
            for s in difflib.SequenceMatcher(None, plain, script).get_matching_blocks()
        )
        coverage = matches / max(1, len(plain))
        if coverage < 0.93 or any(norm(c["text"]) not in script for c in group):
            flags.append("script_mismatch")
        if plain == script:
            text = item["script"]
        start, end = first["start"], last["end"]
        prev = cards[first["index"] - 2]["end"] if first["index"] > 1 else 0
        nxt = cards[last["index"]]["start"] if last["index"] < len(cards) else duration
        a = valley(
            db,
            max(start - 320, (prev + start + 1) // 2),
            min(start + 210, end - 60),
            start - 60,
        )
        b = valley(
            db, max(start + 60, end - 240), min(end + 325, (end + nxt) // 2), end + 60
        )
        if not 0 <= a < b <= duration or "overlap" in flags:
            a, b = start, end
            flags.append("timing")
        row = dict(
            id=uid,
            episode=ep,
            split="holdout" if ep in HELD_OUT else "source",
            line_id=line,
            speaker=name,
            kind=status,
            identity=name if status == "solo" else uid,
            text=text,
            coverage=round(coverage, 4),
            start_ms=a,
            end_ms=b,
            cues=group,
            **item,
        )
        if status == "solo":
            samples = pcm[a * MS : b * MS]
            metrics = measure(samples, text)
            flags.extend(metrics.pop("flags"))
            row.update(metrics)
            path = DATA / "characters" / name / "audio" / f"{uid}.flac"
            path.parent.mkdir(parents=True, exist_ok=True)
            sf.write(path, samples, RATE, subtype="PCM_16")
            row.update(audio=str(path.relative_to(DATA)), sha256=sha(path))
        row["flags"] = sorted(set(flags))
        rows.append(row)
    unused = lines.keys() - {r["line_id"] for r in rows}
    record = {
        "episode": ep,
        "duration_ms": duration,
        "cues": len(cards),
        "turns": len(rows),
        "missing_tags": sum(not c["line_id"] for c in cards),
        "unused_lines": {k: lines[k] for k in sorted(unused)},
        "files": {
            str(p.relative_to(root)): sha(p)
            for p in (
                media,
                folder / "script_w_id.json",
                folder / "subtitles_with_id.srt",
                base / "subtitles.srt",
            )
        },
    }
    rows_to(DATA / "episodes" / f"{ep}.jsonl", rows)
    dump(DATA / "episodes" / f"{ep}.json", record)
    print(
        ep,
        len(cards),
        len(rows),
        sum(not r["flags"] for r in rows),
        "candidates",
        flush=True,
    )


def read_rows(path):
    return [json.loads(x) for x in path.read_text().splitlines()]


def collect():
    by_name = collections.defaultdict(list)
    excluded = []
    for i in range(1, 81):
        for row in read_rows(DATA / "episodes" / f"{i}.jsonl"):
            if row["kind"] == "solo":
                by_name[row["speaker"]].append(row)
            else:
                excluded.append(row)
    rows_to(DATA / "excluded.jsonl", excluded)
    targets = {
        norm(r["text"])
        for rows in [*by_name.values(), excluded]
        for r in rows
        if r["split"] == "holdout"
    }
    summary = {}
    for name, rows in sorted(by_name.items()):
        folder = DATA / "characters" / name
        for r in rows:
            if r["split"] == "source" and norm(r["text"]) in targets:
                r["flags"].append("held_out_text")
        candidates = sorted(
            (r for r in rows if not r["flags"] and r["split"] == "source"),
            key=lambda r: -r["rank"],
        )
        rows_to(folder / "inventory.jsonl", rows)
        rows_to(folder / "candidates.jsonl", candidates)
        summary[name] = {
            "clips": len(rows),
            "cues": sum(len(r["cues"]) for r in rows),
            "episodes": sorted({r["episode"] for r in rows}),
            "seconds": round(sum(r["end_ms"] - r["start_ms"] for r in rows) / 1000, 3),
            "candidates": len(candidates),
            "candidate_episodes": sorted({r["episode"] for r in candidates}),
        }
    dump(DATA / "inventory.json", summary)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("root", type=Path)
    p.add_argument("--jobs", type=int, default=4)
    p.add_argument("--episodes", nargs="+", type=int, default=range(1, 81))
    p.add_argument("--collect", action="store_true")
    args = p.parse_args()
    if not args.collect:
        with concurrent.futures.ProcessPoolExecutor(args.jobs) as pool:
            list(
                pool.map(process, ((args.root.absolute(), ep) for ep in args.episodes))
            )
    if args.collect or set(args.episodes) == set(range(1, 81)):
        collect()
