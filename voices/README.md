# 同福客栈 · 角色人声

Open [the listening page](data/index.html) locally after extraction. Pick a character, search by cue ID or dialogue, and compare 原声 with 合成. 参考录音 plays the actual prompt. The separate [theatre](../theatre/README.md) plays the timed mix and can switch to the original track.

## Episodes 3–6

From `theatre/`, run `npm run episode -- 3 dub` with the prepared six-episode dataset, local model and Python environment. Repeat for 4, 5 and 6. `npm run episode -- 3 verify` checks the local performance and mix when present. Restart the preview after a new mix has been written. The [episode notes](../theatre/RECONSTRUCTION.md) describe local playback and timing decisions.

The local mix keeps source turns where a separate voice reference is unavailable or several people speak together. The synthesizer excludes the target line and windows that overlap it. When the subtitle index has shifted, match the reference recording by speaker and timing. The local assets stay under `data/` and `renders/`. Select 配音时长复核 in the episode listening page for takes that need a timing check.

## Episode 2

[Compare the Episode 2 takes](data/episode-2.html). The local mix uses 829 synthesized turns for eight roles and preserves five ensemble turns. Fifteen takes are flagged for duration review. Choose 配音时长复核 in the listening page to find them. Timing flags indicate extreme duration adjustment or short input, not a transcription check.

With the shared Episode 1–6 dataset and model already prepared, run from the root of the isolated worktree.

```sh
WLWZ_EPISODE=2 .venv/bin/python voices/episode.py --batch 24
WLWZ_EPISODE=2 .venv/bin/python voices/mix.py
WLWZ_EPISODE=2 .venv/bin/python voices/listen.py
WLWZ_EPISODE=2 .venv/bin/python voices/verify.py --dub
```

Takes go in `renders/episode-2/`. The input snapshot is `renders/inputs-2.json`. The player loads `renders/episode-2-dub.wav` and the matching JSON on startup. 佟湘玉 and 邢育森 use different clips from Episodes 3 and 5 because the first production used Episode 2 as their reference. 燕小六 uses another line from Episode 2, with a second reference for the first prompt's own take. No target turn is its own prompt. The dataset's original Episode 1 evaluation split is unchanged. Restart the local player server after mixing.

## Episode 1 and the shared dataset

The input is the audited snapshot at `4a259d6`. Only Episodes 1–6 have matching script and SRT pairs here. Recordings are read from this checkout's `video/` directory or from the main checkout's ignored `video/` folder. No step edits the scripts or subtitles.

| Local output | Contents |
| --- | --- |
| `data/summary.json` | 5,140 clips, about 162 minutes including padding, 28 screenplay speaker labels |
| `data/<name>/manifest.jsonl` | One row per turn, original cues and times, line ID, script, directions, extracted range, metrics and review flags |
| `data/<name>/wav/` | 24 kHz mono signed PCM16, paths in the manifest are relative to `data/` |
| `data/<name>/candidates.jsonl` | Ranked, unflagged clips from Episodes 2–6 only. 1,026 candidates across 19 labels |
| `data/excluded.jsonl` | 150 group or unattributed subtitle cards grouped into 147 turns |
| `data/timing/` | Estimated audio boundaries per card in milliseconds, kept separately from the original timestamps |
| `renders/opening-synthetic.wav` | First 14 takes, starting at 01:29.079, with no underlying episode track |
| `renders/cast-synthetic.wav` | One generated delivery per synthesized role, with short gaps |
| `renders/episode-1-dub.wav` | Full mix from the first subtitle to 1.5 seconds after the last one. MP3 copies accompany the three WAVs |
| `renders/episode-1-dub.json` | Source type, prompt ID, subtitle times, actual mix start, duration flags and 25 Hz jaw motion for each turn |

A speaker label may describe an incidental role such as 客人. Multiple performers could share one label. Clips are cut from the broadcast mix and can contain music, laughter, voices from adjacent dialogue and sound effects. Listen before treating a clip as clean speech. Raw takes on the listening page are at model speed. The theatre plays the timed versions.

## Local build

Use Apple Silicon, ffmpeg on PATH and an isolated Python 3.11 environment at the worktree root. From that root, install the four packages in `voices/requirements.txt`. The models and recordings stay local. Only code, measurements and the short prompt descriptions are tracked.

```sh
uv pip install --python .venv/bin/python -r voices/requirements.txt
HF_HUB_DISABLE_XET=1 .venv/bin/python voices/download.py
export HF_HUB_OFFLINE=1
.venv/bin/python voices/align.py
.venv/bin/python voices/dataset.py
.venv/bin/python voices/verify.py
.venv/bin/python voices/synthesize.py
.venv/bin/python voices/episode.py
.venv/bin/python voices/mix.py
.venv/bin/python voices/listen.py
.venv/bin/python voices/verify.py --dub
```

The checkpoints are [Qwen3 ForcedAligner 0.6B](https://huggingface.co/mlx-community/Qwen3-ForcedAligner-0.6B-bf16) and [Qwen3 TTS Base 1.7B 8-bit](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit). The download is about 4.6 GiB. Skip the download when the two local model directories already exist and are complete. The first verification and listening page also work after dataset extraction alone. Skipping alignment on a fresh build flags every clip for timing review.

The aligner estimates character times in short blocks. The extractor groups adjacent cards with the same line ID up to a 450 ms gap and 11.5 s span. If estimates disagree it falls back to card times. It chooses quiet edges without overlapping adjacent clips. Screening uses speech rate, duration, level, edge energy, dynamic range, clipping, performance directions and timing confidence. These checks cannot establish speaker identity.

## Dubbing choices

Synthesis uses the reference clip and its transcript at inference time. No model training or voice weights are produced. The seven references in `references.json` were auditioned from Episodes 2–5. Prompt text describes the extracted audio and may differ from the full card. 小青 and 小米 each have lines only in Episode 1 here. For these two the renderer selects a different turn of that character in the same episode. They are excluded from the cross-episode evaluation pool.

There are 826 synthetic turns across nine roles. The 11 group turns and 王公子’s only line use the episode audio. Longer gaps include faded portions of the source for the action. The dialogue is mixed without a separate music or effects stem. Unsubtitled speech may remain in the gaps. The model can miss particles, alter dialect or change delivery. The duration review filter catches unusually short or compressed takes.

The mix shortens extended silences and adjusts tempo while preserving pitch. A crowded line can lead its subtitle by up to 160 ms when the preceding take has finished. A take never crosses the next one. The player uses the audio envelope for jaw motion. Original timestamps remain available for comparison.

## Iteration

`episode.py` skips existing takes. Use `--speaker 郭芙蓉` to limit rendering or `--seed 415 --redo ep1-s5-l2-c73` to replace one take. To revise the opening use `synthesize.py --lines 2 4 --seed 415` with the other opening takes already present. Then run the mix, listening page and verification commands again and restart the local theatre server. For changed scripts or prompts, move the old renders directory aside before rebuilding. The saved input snapshot guards against reusing mismatched takes. Rerun alignment and extraction for changed subtitles.

## Public mixes

Use the [episode workflow](../theatre/PRODUCTION.md) from the theatre directory. The public and local editions have separate files. After the solo takes exist, `npm run episode -- 3 public` synthesizes missing ensemble parts, mixes with `--public` and verifies the result. Select each episode by number. The public mixes use generated takes on silence, including 16 ensemble turns in Episodes 1–2 and 126 in Episodes 3–6. 王公子 in Episode 1, 客人 in Episode 3 and 怪声 in Episode 6 remain caption-only. Never publish the local listening page, source recordings or local dub WAV.
