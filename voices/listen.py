"""Build a standalone local listening desk. Paths are relative to data/index.html."""

import json

import numpy as np
import soundfile as sf
from dataset import HERE, MS, RATE
from episode import DATA, EP, LOCAL, REFS, RENDERS, dest, key, rows
from mix import mp3, source
from verify import load


def build():
    summary = json.loads((DATA / "summary.json").read_text())
    refs = REFS
    mix = RENDERS / f"episode-{EP}-dub.json"
    takes = {r["id"]: r for r in json.loads(mix.read_text())} if mix.exists() else {}
    originals = {r["id"]: r for r in rows()}
    # Earlier editions use the original extraction snapshot. Later subtitle
    # edits can renumber cards, so pair by recording time and speaker instead.
    pending = {
        (r["speaker"], r["start"]): r for r in originals.values() if dest(r).exists()
    }
    recording = None
    people = {}
    for name, stats in sorted(summary.items(), key=lambda item: -item[1]["clips"]):
        clips = []
        for r in load(DATA / name / "manifest.jsonl"):
            uid = r["id"]
            clip = {
                "id": uid,
                "text": r["text"],
                "ep": r["episode"],
                "audio": r["audio"],
                "flags": r["flags"],
                "rank": r["rank"],
                "start": r["start_ms"],
                "end": r["end_ms"],
            }
            current = (
                pending.pop((name, r["cues"][0]["start"]), None)
                if r["episode"] == EP
                else None
            )
            if current:
                uid = current["id"]
                clip["id"] = uid
                clip["dub"] = "../" + dest(current).relative_to(HERE).as_posix()
                clip["review"] = takes.get(uid, {}).get("review", False)
                if name in LOCAL:
                    clip["ref"] = name + "/wav/" + key(current) + ".wav"
            clips.append(clip)
        # For a genuinely new cue, extract the current window in a separate
        # folder. Leave all archived prompts, IDs and timing files unchanged.
        for (speaker, start), row in list(pending.items()):
            if speaker != name:
                continue
            pending.pop((speaker, start))
            if recording is None:
                recording = source()
            uid = row["id"]
            sample = DATA / "comparisons" / f"{uid}.wav"
            sample.parent.mkdir(exist_ok=True)
            sf.write(sample, recording[start * MS : row["end"] * MS], RATE)
            clip = {
                "id": uid,
                "text": row["text"],
                "ep": EP,
                "audio": sample.relative_to(DATA).as_posix(),
                "flags": ["timing_review"],
                "rank": 0,
                "start": start,
                "end": row["end"],
                "dub": "../" + dest(row).relative_to(HERE).as_posix(),
                "review": takes.get(uid, {}).get("review", False),
            }
            if name in LOCAL:
                clip["ref"] = name + "/wav/" + key(row) + ".wav"
            clips.append(clip)
        people[name] = dict(**stats, items=clips)
        people[name]["clips"] = len(clips)
        if (
            name in refs
            and (DATA / refs[name].get("audio", name + "/reference.wav")).exists()
        ):
            people[name]["reference"] = {"audio": name + "/reference.wav", **refs[name]}
    js = json.dumps(people, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    page = (HERE / "listen.html").read_text().replace("/* DATA */ {}", js)
    if js not in page:
        raise ValueError("Missing data placeholder in listen.html")
    if pending:
        raise ValueError(f"Missing roles for {len(pending)} timed comparisons")
    if EP > 1:
        number = "〇一二三四五六"[EP]
        page = page.replace("人声校听", f"第{number}回配音校听")
    (DATA / ("index.html" if EP == 1 else f"episode-{EP}.html")).write_text(page)


def reel():
    ids = [
        "ep1-s1-l5-c5",
        "ep1-s1-l12-c15",
        "ep1-s4-l3-c56",
        "ep1-s24-l4-c314",
        "ep1-s5-l2-c73",
        "ep1-s25-l11-c366",
        "ep1-s4-l8-c65",
        "ep1-s11-l2-c139",
        "ep1-s25-l58-c422",
    ]
    lines = {r["id"]: r for r in rows()}
    audio = []
    for uid in ids:
        path = dest(lines[uid])
        if path.exists():
            signal, sr = sf.read(path)
            assert sr == RATE
            signal *= min(0.9 / max(abs(signal)), 0.09 / np.sqrt(np.mean(signal**2)))
            audio.extend([signal, np.zeros(RATE // 2)])
            print(lines[uid]["speaker"], lines[uid]["text"])
    if audio:
        path = RENDERS / "cast-synthetic.wav"
        sf.write(path, np.concatenate(audio[:-1]), RATE)
        mp3(path)
    opening = RENDERS / "opening-synthetic.wav"
    if opening.exists():
        mp3(opening)


if __name__ == "__main__":
    build()
    if EP == 1:
        reel()
