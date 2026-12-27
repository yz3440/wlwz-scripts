"""Verify every cue against its source, then check PCM headers and dub coverage."""

import argparse
import json
import wave
from collections import defaultdict

from dataset import EPISODES, HERE, MS, RATE, audio_bounds, read_cues, turns
from episode import DATA, EP, LOCAL, REFS, RENDERS, dest, key, parts, rows, source_clips


def load(path):
    return [json.loads(line) for line in path.read_text().splitlines()]


def check_audio(path, ms=None):
    with wave.open(str(path), "rb") as f:
        assert (f.getnchannels(), f.getframerate(), f.getsampwidth()) == (1, RATE, 2), (
            path
        )
        frames = f.getnframes()
        assert frames > 0 and (ms is None or frames == ms * MS), (path, frames, ms)
        f.setpos(frames - 1)
        assert len(f.readframes(1)) == 2, path


def check_data():
    by_ep = defaultdict(list)
    summary = json.loads((DATA / "summary.json").read_text())
    for name, stats in summary.items():
        folder = DATA / name
        manifest = load(folder / "manifest.jsonl")
        assert len(manifest) == stats["clips"]
        assert sum(len(r["cues"]) for r in manifest) == stats["cues"]
        assert (
            round(sum(r["end_ms"] - r["start_ms"] for r in manifest) / 1000, 2)
            == stats["seconds"]
        )
        choices = load(folder / "candidates.jsonl")
        assert len(choices) == stats["candidates"]
        assert choices == sorted(
            [r for r in manifest if not r["flags"] and r["episode"] != 1],
            key=lambda r: -r["rank"],
        )
        for r in manifest:
            assert r["speaker"] == name and r["audio"] == f"{name}/wav/{r['id']}.wav"
            check_audio(DATA / r["audio"], r["end_ms"] - r["start_ms"])
            by_ep[r["episode"]].append(r)
    excluded = load(DATA / "excluded.jsonl")
    for row in excluded:
        assert "audio" not in row and row["flags"] == ["group_or_unattributed"]
        by_ep[row["episode"]].append(row)

    index = {}
    count = 0
    folders = list(EPISODES.glob("*/clean[-_]match/script_w_id.json"))
    assert set(by_ep) == {int(p.parents[1].name) for p in folders}
    for path in folders:
        ep = int(path.parents[1].name)
        cues = read_cues(path.parent)
        timings = audio_bounds(cues, DATA / "timing" / f"{ep}.json")
        expected = turns(cues)
        count += len(cues)
        last = 0
        for row, group in zip(
            sorted(by_ep[ep], key=lambda r: r["cues"][0]["index"]),
            expected,
            strict=True,
        ):
            first = group[0]
            assert (
                row["id"] == f"{first['line_id']}-c{first['index']}"
                and row["id"] not in index
            )
            index[row["id"]] = row
            assert (
                row["speaker"] == first["speaker"]
                and row["line_id"] == first["line_id"]
            )
            assert row["split"] == ("eval" if ep == 1 else "source")
            assert row["cues"] == [
                {k: c[k] for k in ("index", "start", "end", "text")} for c in group
            ]
            assert last <= row["start_ms"] < row["end_ms"], row["id"]
            if "audio" in row and any(
                timings[c["index"] - 1]["uncertain"] for c in group
            ):
                assert "timing_review" in row["flags"]
            last = row["end_ms"]
    print(
        count,
        "cues checked,",
        len(index) - len(excluded),
        "clips,",
        len(excluded),
        "excluded turns",
    )
    for name, ref in json.loads((HERE / "references.json").read_text()).items():
        r = index[ref["id"]]
        assert r["speaker"] == name and r["split"] == "source"
        assert ref["start"] < r["end_ms"] and ref["end"] > r["start_ms"]
    return index


def check_dub(index):
    lines = json.loads((RENDERS / f"episode-{EP}-dub.json").read_text())
    check_audio(
        RENDERS / f"episode-{EP}-dub.wav", lines[-1]["end"] + 1500 - lines[0]["start"]
    )
    if EP == 1:
        check_audio(RENDERS / "opening-synthetic.wav", 115000 - lines[0]["start"])
    generated = 0
    for i, (r, expected) in enumerate(zip(lines, rows(), strict=True)):
        assert all(r[k] == v for k, v in expected.items())
        assert r["mixed_ms"] > 0 and max(r["jaw"]) > 0, r["id"]
        if i + 1 < len(lines):
            assert r["mix_start"] + r["mixed_ms"] <= lines[i + 1]["mix_start"]
        if r["source"] == "synthetic":
            generated += 1
            check_audio(dest(r))
            ref = index[r["reference"]]
            assert ref["id"] != r["id"] and ref["speaker"] == r["speaker"]
            assert ref["episode"] != EP or ref["id"] in LOCAL[r["speaker"]]
            if EP >= 3:
                expected_id = (
                    REFS[r["speaker"]]["id"] if r["speaker"] in REFS else key(r)
                )
                assert ref["id"] == expected_id
                if ref["episode"] == EP:
                    assert not r["id"].startswith(ref["line_id"] + "-c")
                    assert r["end"] <= ref["start_ms"] or r["start"] >= ref["end_ms"]
        else:
            assert (
                r["source"] == "original"
                and r["speaker"] not in REFS
                and r["speaker"] not in LOCAL
            )
    print(
        generated,
        "generated turns,",
        len(lines) - generated,
        "source turns,",
        sum(r["review"] for r in lines),
        "for review",
    )


def check_public():
    """Inspect the actual PCM outside every declared synthetic turn."""
    import numpy as np

    base = RENDERS / f"episode-{EP}-public"
    lines = json.loads(base.with_suffix(".json").read_text())
    path = base.with_suffix(".wav")
    origin = lines[0]["start"]
    check_audio(path, lines[-1]["end"] + 1500 - origin)
    with wave.open(str(path), "rb") as wav:
        samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2")
    cursor = 0
    spoken = 0
    for r, expected in zip(lines, rows(), strict=True):
        assert all(r[k] == v for k, v in expected.items()), r["id"]
        voices = parts(expected)
        if not voices:
            assert r["source"] == "subtitle" and not r["jaw"]
            continue
        assert r["source"] == "synthetic" and max(r["jaw"]) > 0, r["id"]
        if len(voices) > 1:
            assert r["parts"] == [p["id"] for p in voices]
        else:
            assert r["reference"] != r["id"]
        for p in voices:
            check_audio(dest(p))
        first = (r["mix_start"] - origin) * MS
        last = first + r["mixed_ms"] * MS
        # The manifest rounds each take length to the nearest millisecond.
        assert first >= cursor - MS
        assert not samples[cursor:first].any(), r["id"]
        assert first < last <= len(samples) and samples[first:last].any()
        cursor = last + MS
        spoken += 1
    assert not samples[cursor:].any()
    print(
        f"Episode {EP}: {spoken} synthetic, {len(lines) - spoken} caption only, silent gaps verified"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dub", action="store_true")
    parser.add_argument("--public", action="store_true")
    args = parser.parse_args()
    if args.public:
        check_public()
    elif args.dub:
        # Validate each mix against its own performance and the actual prompt
        # library. A reindexed card in another episode cannot invalidate this mix.
        check_dub({c["id"]: c for c in source_clips()})
    else:
        check_data()
