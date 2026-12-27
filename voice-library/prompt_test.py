"""Controlled ICL trial for a role flagged by independent paired comparisons."""

import argparse
from pathlib import Path

import numpy as np
import soundfile as sf
from compare import anchors, pitch, prepare
from corpus import DATA, MS, RATE, dump, norm
from profiles import encode, read_clip, unit
from public_mix import fitting
from synthesize import batch, get_profile, originals


def run(args):
    from mlx_audio.tts.utils import load_model

    model = load_model(str(args.models / "qwen"))
    center = np.load(DATA / "center.npy")
    name = "吕秀才"
    fit = fitting(args.handoff)
    development = anchors(args.handoff, args.legacy_data)
    confirmation = anchors(args.handoff, args.legacy_data, offset=12)
    excluded = {
        norm(x["text"])
        for dataset in (development, confirmation)
        for x in dataset[name]
    }
    folder = DATA / "evaluation" / "prompt-test"
    folder.mkdir(parents=True, exist_ok=True)

    def embed(y):
        return unit(unit(encode(model, prepare(y))) - center)

    def probe(ep, positive, test_set, prompt_eps):
        lines, _ = originals(args.handoff, ep)
        first = lines[0]["start"]
        test = [
            r
            for r in lines
            if r["speaker"] == name
            and not r["review"]
            and 1500 <= r["mixed_ms"] <= 3400
            and norm(r["text"]) not in excluded
        ][:positive]
        means = {
            n: unit(np.mean([embed(read_clip(r)) for r in test_set[n]], axis=0))
            for n in ("白展堂", "李大嘴", "吕秀才")
        }
        vector, sources, _ = get_profile(name, test)
        report = []
        for prompt in [None] + [s for s in sources if s["episode"] in prompt_eps]:
            rows = []
            key = prompt["id"] if prompt else "prior"
            if prompt:
                takes = batch(model, test, (vector, sources, prompt), 311)
            for i, t in enumerate(test):
                if prompt:
                    y = fit(takes[i], t["mixed_ms"] / 1000)
                    sf.write(folder / f"{t['id']}-{key}.wav", y, RATE)
                else:
                    y, _ = sf.read(
                        args.handoff / f"renders/episode-{ep}-public.wav",
                        start=(t["mix_start"] - first) * MS,
                        frames=t["mixed_ms"] * MS,
                        dtype="float32",
                    )
                z = embed(y)
                own = float(z @ means[name])
                other = max(float(z @ v) for n, v in means.items() if n != name)
                rows.append(
                    {
                        "id": t["id"],
                        "own": own,
                        "margin": own - other,
                        "pitch": pitch(prepare(y)),
                    }
                )
            summary = {
                "id": key,
                "own": round(float(np.mean([r["own"] for r in rows])), 4),
                "margin": round(float(np.mean([r["margin"] for r in rows])), 4),
                "wins": sum(r["margin"] > 0 for r in rows),
                "n": len(rows),
            }
            print(ep, summary, flush=True)
            report.append({**summary, "rows": rows})
        dump(
            folder / f"ep{ep}.json",
            {
                "results": report,
                "anchors": {k: [r["id"] for r in test_set[k]] for k in means},
            },
        )
        return report

    screening = probe(3, 5, development, [38, 29, 74, 75, 44])
    best = max(screening[1:], key=lambda r: r["own"] + r["margin"])
    probe(4, 10, confirmation, [int(best["id"].split("-")[0][2:])])


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    for arg in ("handoff", "legacy-data", "models"):
        p.add_argument("--" + arg, required=True, type=Path)
    run(p.parse_args())
