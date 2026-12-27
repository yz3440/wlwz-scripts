"""Local reference-conditioned dubbing. Render the opening exchange on the source clock."""

import argparse
import json
import re
import subprocess

import numpy as np
import soundfile as sf
from dataset import EPISODES, HERE, MS, RATE, read_cues, recordings, turns

RENDERS = HERE / "renders"
# Punctuation and pauses for the cue text, in order. No DVD-only words.
OPENING = [
    "我得走！",
    "老邢……",
    "我公务在身，我心系百姓！",
    "你听我说……",
    "啥也别说了，事已至此，各安天命吧。",
    "不要走！",
    "我得走！",
    "你走，我就死给你看。",
    "你这又是何苦呢？",
    "不苦，留不住你的心，",
    "也要留住你的人。",
    "要是人也留不住呢？",
    "那就麻烦你，把上个月的酒钱结了吧。",
    "算盘伺候！",
]


def reference(speaker, ref):
    path = HERE / "data" / speaker / "reference.wav"
    path.parent.mkdir(parents=True, exist_ok=True)
    ep = int(re.match(r"ep(\d+)", ref["id"])[1])
    if ep == 1:
        raise ValueError("Keep episode 1 out of the reference set")
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-ss",
            str(ref["start"] / 1000),
            "-i",
            str(recordings() / f"episode-{ep}.webm"),
            "-t",
            str((ref["end"] - ref["start"]) / 1000),
            "-ar",
            str(RATE),
            "-ac",
            "1",
            str(path),
        ],
        check=True,
    )
    return str(path)


def utterances():
    cues = read_cues(EPISODES / "1" / "clean-match")
    rows = []
    for group, text in zip(
        turns([c for c in cues if c["scene"] == 1]), OPENING, strict=True
    ):
        if re.sub(r"\W", "", text) != re.sub(
            r"\W", "", "".join(c["text"] for c in group)
        ):
            raise ValueError("Review changed opening cue " + text)
        first = group[0]
        rows.append(
            {
                "text": text,
                "speaker": first["speaker"],
                "start": first["start"],
                "end": group[-1]["end"],
                "id": f"{first['line_id']}-c{first['index']}",
            }
        )
    return rows


def tempo(speed):
    # ffmpeg skips samples at ratios above two. Chain smaller stages instead.
    stages = []
    while speed > 2:
        stages.append("atempo=2")
        speed /= 2
    return ",".join([*stages, f"atempo={speed}"])


def fit(take, seconds):
    # Remove extended model silence, fit the line to its slot without shifting pitch.
    active = np.flatnonzero(np.abs(take) > np.max(np.abs(take)) * 0.025)
    if not len(active):
        raise ValueError("Empty take")
    take = take[max(0, active[0] - 720) : active[-1] + 1680]
    speed = max(0.86, len(take) / (RATE * seconds))
    if abs(speed - 1) > 0.02:
        raw = subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-f",
                "f32le",
                "-ar",
                str(RATE),
                "-ac",
                "1",
                "-i",
                "-",
                "-af",
                tempo(speed),
                "-f",
                "f32le",
                "-",
            ],
            input=take.astype("<f4").tobytes(),
        )
        take = np.frombuffer(raw, dtype="<f4").copy()
    take = take[: round(seconds * RATE)]
    take *= min(
        0.93 / max(0.001, np.max(np.abs(take))),
        0.092 / max(0.001, np.mean(take**2) ** 0.5),
    )
    take[:120] *= np.linspace(0, 1, 120)
    take[-240:] *= np.linspace(1, 0, 240)
    return take


def render(seed, selected):
    import mlx.core as mx
    from mlx_audio.tts.utils import load_model

    rows = utterances()
    refs = json.loads((HERE / "references.json").read_text())
    RENDERS.mkdir(parents=True, exist_ok=True)
    paths = {sp: reference(sp, ref) for sp, ref in refs.items()}
    model = load_model(str(HERE / "models" / "qwen"))
    for i, row in enumerate(rows):
        if selected and i + 1 not in selected:
            continue
        sp = row["speaker"]
        mx.random.seed(seed + i)
        results = list(
            model.generate(
                text=row["text"],
                lang_code="chinese",
                ref_audio=paths[sp],
                ref_text=refs[sp]["text"],
                temperature=0.68,
                max_tokens=120,
            )
        )
        wave = np.concatenate([np.array(x.audio).reshape(-1) for x in results])
        if model.sample_rate != RATE:
            raise ValueError("Unexpected model sample rate")
        sf.write(RENDERS / (row["id"] + ".wav"), wave, RATE)
        print(i + 1, sp, row["text"], round(len(wave) / RATE, 2), flush=True)
    compose(rows)


def compose(rows):
    origin = rows[0]["start"]
    track = np.zeros((115000 - origin) * MS, dtype="float32")
    for i, row in enumerate(rows):
        wav = RENDERS / (row["id"] + ".wav")
        wave, sr = sf.read(wav, dtype="float32")
        if sr != RATE:
            raise ValueError(wav)
        next_start = rows[i + 1]["start"] if i + 1 < len(rows) else 115000
        slot = min(row["end"] + 240, next_start - 28) - row["start"]
        take = fit(wave, slot / 1000)
        start = (row["start"] - origin) * MS
        track[start : start + len(take)] = take
    sf.write(RENDERS / "opening-synthetic.wav", track, RATE)
    (RENDERS / "opening.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2)
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=326)
    parser.add_argument("--lines", nargs="+", type=int)
    parser.add_argument("--mix-only", action="store_true")
    args = parser.parse_args()
    if args.mix_only:
        compose(utterances())
    else:
        render(args.seed, args.lines)
