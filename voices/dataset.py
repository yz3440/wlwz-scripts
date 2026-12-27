"""Extract individual utterances from the committed, aligned episodes."""

import argparse
import collections
import itertools
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np
import pysrt

HERE = Path(__file__).resolve().parent
EPISODES = HERE.parent / "content-output" / "episodes"
RATE = 24000
MS = RATE // 1000
TAG = re.compile(r"^(.*?)\s*\[(ep(\d+)-s(\d+)-l(\d+))\]$")


def write_rows(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf8") as f:
        for row in rows:
            print(json.dumps(row, ensure_ascii=False), file=f)


def recordings():
    local = HERE.parent / "video"
    if (local / "episode-1.webm").exists():
        return local
    common = subprocess.check_output(
        ["git", "rev-parse", "--path-format=absolute", "--git-common-dir"],
        cwd=HERE,
        text=True,
    ).strip()
    return Path(common).parent / "video"


def read_cues(folder, *, combine_duplicates=False):
    script = json.loads((folder / "script_w_id.json").read_text())
    ep = int(folder.parent.name)
    lines = {}
    for scene in script["scenes"]:
        for dialog in scene.get("performances", []):
            if dialog["type"] != "dialog":
                continue
            directions = []
            for item in dialog["performances"]:
                if item["type"] == "speaker-action":
                    directions.append(item["description"])
                elif item["type"] == "line":
                    name = dialog["speaker"]
                    if not re.fullmatch(r"[\w、，· ]+", name):
                        raise ValueError(f"Unexpected speaker {name!r}")
                    lines[item["lineId"]] = (name, item["line"], directions)
                    directions = []
    cues = []
    for index, c in enumerate(pysrt.open(folder / "subtitles_with_id.srt"), 1):
        m = TAG.fullmatch(c.text)
        if not m or int(m[3]) != ep or m[2] not in lines:
            raise ValueError(f"Unresolved cue: {ep}, {c.index}")
        if c.index != index or c.end <= c.start:
            raise ValueError(f"Invalid source cue {ep}, {c.index}")
        if (
            combine_duplicates
            and cues
            and c.start.ordinal < cues[-1]["end"]
            and cues[-1]["text"] == m[1]
            and cues[-1]["line_id"] == m[2]
        ):
            cues[-1]["end"] = max(cues[-1]["end"], c.end.ordinal)
            continue
        if (
            c.start.ordinal < 0
            or c.end <= c.start
            or (cues and c.start.ordinal < cues[-1]["end"])
        ):
            raise ValueError(f"Check timing or index of episode {ep}, cue {c.index}")
        speaker, script, direction = lines[m[2]]
        cues.append(
            {
                "index": len(cues) + 1,
                "start": c.start.ordinal,
                "end": c.end.ordinal,
                "speaker": speaker,
                "line_id": m[2],
                "text": m[1],
                "scene": int(m[4]),
                "script": script,
                "direction": direction,
            }
        )
    return cues


def turns(cues):
    groups = []
    for cue in cues:
        if (
            not groups
            or groups[-1][-1]["line_id"] != cue["line_id"]
            or cue["start"] - groups[-1][-1]["end"] > 450
            or cue["end"] - groups[-1][0]["start"] > 11500
        ):
            groups.append([])
        groups[-1].append(cue)
    return groups


def db(signal):
    return 10 * np.log10(
        1e-10 + np.mean(np.square(signal, dtype=np.float64)) / 32768**2
    )


def boundary(samples, edge, neighbor, direction):
    # Keep the whole card, then look for a quiet cut in our half of the gap.
    pad = min(225, abs(edge - neighbor) // 2)
    if pad < 25:
        return edge + direction * pad

    def score(offset):
        ms = edge + direction * offset
        return db(samples[(ms - 8) * MS : (ms + 8) * MS]) + abs(offset - 115) * 0.04

    return edge + direction * min(range(20, pad + 1, 5), key=score)


def score_clip(samples, text, direction):
    duration = len(samples) / RATE
    chars = len(re.sub(r"\W", "", text))
    overall = db(samples)
    edge = max(db(samples[: MS * 30]), db(samples[-MS * 30 :]))
    windows = np.pad(samples, (0, (-len(samples)) % 480)).reshape(-1, 480).astype(float)
    spread = np.percentile(10 * np.log10(1 + np.mean(windows**2, axis=1)), [90, 10])
    dynamic = spread[0] - spread[1]
    flags = []
    if not 1.8 <= duration <= 10:
        flags.append("duration")
    if chars < 6 or not 1.6 <= chars / duration <= 7.5:
        flags.append("text_rate")
    if overall < -40:
        flags.append("quiet")
    if edge > overall - 8:
        flags.append("active_boundary")
    if dynamic < 13:
        flags.append("steady_background")
    if np.mean(np.abs(samples.astype(np.int32)) >= 32766) > 0.0005:
        flags.append("clipping")
    if re.search("唱|口技|学猫叫|画外音", "".join(direction)):
        flags.append("performance")
    rank = dynamic + min(25, overall - edge) - abs(duration - 5) * 3
    return {
        "flags": flags,
        "rank": round(float(rank), 2),
        "rms_dbfs": round(float(overall), 1),
        "edge_dbfs": round(float(edge), 1),
        "dynamic_db": round(float(dynamic), 1),
    }


def audio_bounds(cues, path):
    if not path.exists():
        return [{"start": c["start"], "end": c["end"], "uncertain": True} for c in cues]
    timing = json.loads(path.read_text())
    for c, t in zip(cues, timing, strict=True):
        if (t["id"], t["text"]) != (c["line_id"], c["text"]):
            raise ValueError(f"Re-run align.py for stale {path}")
    # For conflicting predictions revert the affected range to the card timing.
    while True:
        conflicts = [
            i
            for i in range(1, len(timing))
            if timing[i - 1]["end"] > timing[i]["start"]
        ]
        if not conflicts:
            return timing
        for i in conflicts:
            for k in (i - 1, i):
                timing[k].update(
                    start=cues[k]["start"], end=cues[k]["end"], uncertain=True
                )


def extract(folder, video, output):
    ep = int(folder.parent.name)
    cues = read_cues(folder)
    timing = audio_bounds(cues, output / "timing" / f"{ep}.json")
    path = video / f"episode-{ep}.webm"
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-i",
            str(path),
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
    if cues[-1]["end"] > duration:
        raise ValueError(f"Recording is shorter than cue sheet: {path}")
    rows = []
    for parts in turns(cues):
        first, last = parts[0], parts[-1]
        speaker = first["speaker"]
        before = timing[first["index"] - 2]["end"] if first["index"] > 1 else 0
        after = (
            timing[last["index"]]["start"] if last["index"] < len(cues) else duration
        )
        aligned = timing[first["index"] - 1 : last["index"]]
        a = boundary(pcm, aligned[0]["start"], before, -1)
        b = boundary(pcm, aligned[-1]["end"], after, 1)
        if not 0 <= a < b <= duration:
            raise ValueError((ep, first["index"], a, b))
        uid = f"{first['line_id']}-c{first['index']}"
        text = "，".join(x["text"].replace(" ", "，") for x in parts)
        if re.sub(r"\W", "", text) == re.sub(r"\W", "", first["script"]):
            text = first["script"]
        row = {
            "id": uid,
            "episode": ep,
            "scene": first["scene"],
            "line_id": first["line_id"],
            "speaker": speaker,
            "start_ms": a,
            "end_ms": b,
            "text": text,
            "script": first["script"],
            "directions": first["direction"],
            "split": "eval" if ep == 1 else "source",
            "cues": [
                {k: c[k] for k in ("index", "start", "end", "text")} for c in parts
            ],
        }
        if speaker in {"众人", "怪声"} or re.search("[、，]", speaker):
            rows.append(dict(**row, flags=["group_or_unattributed"]))
            continue
        samples = pcm[a * MS : b * MS]
        row.update(score_clip(samples, text, first["direction"]))
        if any(m["uncertain"] for m in aligned):
            row["flags"].append("timing_review")
        if any(v["start"] - u["end"] > 900 for u, v in itertools.pairwise(aligned)):
            row["flags"].append("internal_gap")
        relative = Path(speaker) / "wav" / (uid + ".wav")
        dest = output / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(dest), "wb") as f:
            f.setparams((1, 2, RATE, len(samples), "NONE", "not compressed"))
            f.writeframes(samples.tobytes())
        rows.append(dict(**row, audio=relative.as_posix()))
    print(f"ep{ep}: {len(cues)} cues, {len(rows)} turns", flush=True)
    return rows


def build(video, output):
    by_speaker = collections.defaultdict(list)
    excluded = []
    folders = sorted(
        EPISODES.glob("*/clean[-_]match/script_w_id.json"),
        key=lambda p: int(p.parents[1].name),
    )
    if not folders or len({s.parents[1] for s in folders}) != len(folders):
        raise ValueError("Missing or duplicate alignment folders")
    for path in folders:
        for row in extract(path.parent, video, output):
            if "audio" in row:
                by_speaker[row["speaker"]].append(row)
            else:
                excluded.append(row)
    write_rows(output / "excluded.jsonl", excluded)
    summary = {}
    for speaker, rows in sorted(by_speaker.items()):
        directory = output / speaker
        write_rows(directory / "manifest.jsonl", rows)
        candidates = sorted(
            (r for r in rows if not r["flags"] and r["split"] == "source"),
            key=lambda r: -r["rank"],
        )
        write_rows(directory / "candidates.jsonl", candidates)
        summary[speaker] = {
            "clips": len(rows),
            "cues": sum(len(r["cues"]) for r in rows),
            "seconds": round(sum(r["end_ms"] - r["start_ms"] for r in rows) / 1000, 2),
            "candidates": len(candidates),
        }
    (output / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", type=Path)
    parser.add_argument("--output", type=Path, default=HERE / "data")
    args = parser.parse_args()
    build(args.video or recordings(), args.output)
