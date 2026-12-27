# 同福客栈 · 角色声库

Open [the local listening desk](data/index.html) on the Mac that holds the recordings. A diamond marks a role with a multi-episode profile. Choose 入选参考 for the selected recordings, 初筛候选 for the wider screened set, 留出集 for Episodes 1–6 or 全部录音 for the complete labeled inventory. Search by text or cue ID. The comparison buttons for 佟湘玉, 白展堂 and 郭芙蓉 play the earlier synthetic mix and a new model-speed take. The page loads audio only on request.

The source for this build has one WebM and one tagged script/SRT pair for each of 80 episodes. Read `clean-match` for Episodes 1–3 and `clean_match` for the remaining episodes. The build requires exactly one pair per episode. Some worktrees contain only the first few pairs. Point `SOURCE` at the complete local project checkout. The program preserves all original materials.

## What the files mean

* [Verification](data/verification.json) reports coverage, source integrity, exclusions and the held-out speaker diagnostic. [Profiles](data/profiles.json) lists each role, including those without adequate evidence. [Rejected or unattributed turns](data/excluded.jsonl) keep separate identities for unresolved roles. Group labels, generic speakers and untagged cues are never split into individual voice examples. Distinct labels such as 展堂 and 白展堂 stay separate.
* `data/episodes/N.json` records SHA-256 digests, duration and script lines lacking matching subtitle cards. `N.jsonl` preserves every turn with subtitle times, script line ID, scene, original speaker label, direction and extraction boundaries. Missing tags, order reversals and overlapping cards remain flagged. A subtitle timestamp is an estimate of the audible boundary.
* `data/characters/NAME/inventory.jsonl` indexes the 24 kHz mono PCM16 FLACs. It includes short, loud, uncertain, noisy and possibly mislabeled material. `candidates.jsonl` contains source clips passing the initial filters. `screened.jsonl` records surviving timing checks and scores. `approved.jsonl` contains only the automatically selected sources. There is no manual sign-off. Broadcast audio may contain music, overlapping speech or effects even after screening.
* The entire first six episodes are reserved for evaluation. Candidate selection rejects duplicated held-out utterances, weak text alignment, odd rates, active cuts, obvious background noise and directions indicating vocal effects. The offline Qwen aligner tests words against audio on candidates and evaluation examples. The second pass retries ambiguous boundaries in isolation for the held-out set, 邢育森 and 小米. The aligner takes the transcript as given. It cannot confirm the spoken wording independently.
* The Qwen Base speaker encoder produces a vector for each surviving clip. Source-only centering reduces the large shared component for selection and evaluation. Ranking compares each clip with the same role from **other episodes** and with competing roles. A centered cosine of at least 0.18 and a margin of at least 0.025, distinct texts, different episodes and five or more surviving examples are the working thresholds. They are engineering choices, not evidence of perfect voice identification.
* `speaker.npy` averages normalized **uncentered** vectors and restores the typical embedding norm. MLX-Audio 0.6.13 accepts one audio and transcript pair for its codec prefix. `synthesize.conditioned` temporarily supplies the profile vector when this model instance requests the speaker token, checks that the model used it and restores the original encoder. One representative selected clip still influences cadence and pronunciation. No weights are trained or modified. Keep the library, source clips, prompts, embeddings and local previews private.

## Rebuild locally

Use Python 3.11 with the packages in [requirements.txt](requirements.txt), ffmpeg, Apple Silicon and the existing local `align` and `qwen` checkpoints. The commands below run in `voice-library/`. `HANDOFF` is a read-only copy of `voices/` with `synthesize.py`, `dataset.py`, original `renders/inputs*.json` and `renders/episode-N-public.{wav,json}`. `LEGACY` is the existing six-episode clip library with the original time ranges used for prompt validation. Set `SOURCE`, `VOICES` and `HANDOFF` to those project paths. Example shell commands use the existing MLX environment next to `VOICES`.

```sh
PYTHON="$VOICES/../.venv/bin/python"
MODELS="$VOICES/models"
LEGACY="$VOICES/data"
export HF_HUB_OFFLINE=1 PYTHONDONTWRITEBYTECODE=1
"$PYTHON" -m unittest -v
"$PYTHON" corpus.py "$SOURCE" --jobs 5
"$PYTHON" profiles.py --models "$MODELS" --refine "$MODELS"
"$PYTHON" verify.py --corpus "$SOURCE"
"$PYTHON" synthesize.py --models "$MODELS" --handoff "$HANDOFF" --demo
"$PYTHON" listen.py
open data/index.html
```

The inventory can be rebuilt in pieces using `corpus.py "$SOURCE" --episodes 7 8` and then `corpus.py "$SOURCE" --collect`. For new text use a profile with at least five verified sources. Use a fresh `--out` directory when changing the model, script, profile, seed or batch layout. Existing production takes resume only with matching plan snapshots.

```sh
"$PYTHON" synthesize.py --models "$MODELS" --speaker 白展堂 --text '客官，今儿想吃点啥？' --out data/preview
```

`--text` is for new dialogue. Never treat a line from a source episode as unseen by passing it in as new text. To evaluate another episode, change `HELD_OUT` first, rebuild the data and recalculate all profiles. Target-aware production accepts only Episodes 1–6 and rejects source episodes matching the target.

## Six-episode synthetic masters

```sh
"$PYTHON" synthesize.py --models "$MODELS" --handoff "$HANDOFF" --guarded-single
"$PYTHON" synthesize.py --models "$MODELS" --handoff "$HANDOFF" --episodes 1 2 3 4 5 6 --batch 36
"$PYTHON" public_mix.py --handoff "$HANDOFF" --legacy-data "$LEGACY" --episodes 1 2 3 4 5 6
"$PYTHON" verify.py --handoff "$HANDOFF" --legacy-data "$LEGACY" --episodes 1 2 3 4 5 6
"$PYTHON" compare.py --models "$MODELS" --handoff "$HANDOFF" --legacy-data "$LEGACY" --episodes 1 2 3 4 5 6
```

Local production writes to `../.context/production`. It uses the previous release clock, tempo fitting and fades. The mixer has access only to generated takes and the previous synthetic master for audio. It preserves a verified prior slice for insufficient evidence, mixed-profile ensembles or some extreme duration deviations. It never retains a source that shares the target script line or overlaps the target time in that episode. The three 小米 turns use a separate, lower-confidence Episode 76 single prompt. They do not count toward aggregate coverage. Previously unvoiced turns remain caption-only.

`verify.py` checks release IDs, text, timing, gap silence, non-overlap, exact PCM length, 25 Hz jaw data, source and take hashes and provenance. A previous synthetic slice must match the corresponding previous public PCM bytes. The master handoff includes just six synthetic WAVs, six matching JSON files, `verification.json` and `SHA256SUMS`. Packaging applies the PS1 treatment separately. Never include the source dataset or production evidence in the published player.

The release keeps the earlier 吕秀才 voice and ensembles that include him. The first Episode 1 trial regressed against independent real speech. `prompt_test.py` compared five approved audio prompts on Episode 3, then tested the best alternate on ten different Episode 4 lines with a separate group of evaluation anchors. The encoder still associated all ten with another character. His aggregate remains available for local experimentation. The same encoder also confused his earlier takes, so this check cannot establish the actor’s identity.

For 燕小六, the early performances differ in pitch from much of the later material. Episode 2 trials tested three representative prompts. The Episode 42 prompt gave the closest median pitch to the previous synthetic turns. The small held-out set still showed considerable confusion with other characters. The mixer therefore retains 27 verified earlier turns. The three previous references sharing `ep2-s19-l29` are replaced using the ten-episode profile with the Episode 42 cue. All five earlier same-script prompt exceptions across both affected roles are removed.

The small `held-out.jsonl` diagnostic compares real held-out clips with the source profiles. The independent `compare.py` diagnostic selects actual old and new **public** turns with the same text, omits reference lines and overlaps from real evaluation anchors, and applies the same normalization, encoder and pitch estimator to both versions. The paired bootstrap only reflects variation in the sample of turns. Qwen's own embedding space has biases, pitch extraction can make octave errors, and these metrics cannot replace listening or establish transcript accuracy.

## Episodes 7–10

Use the same local corpus and a separate working directory. The following steps expect the reviewed theatre cue plans under `CUES` as `7.json` through `10.json`. Each file is a list of turns with `id`, `speaker`, `start`, `end`, `text` and optional `cast` for groups. The millisecond clock, card indices and spoken words must match the inventory. Inferred speakers for untagged cards use the distinct `sN-uINDEX-cINDEX` notation. An unresolved role or incomplete ensemble is caption-only. The five alternate school roles in Episode 9 use their corresponding ensemble character voices.

```sh
"$PYTHON" extension.py --models "$MODELS" --cues "$CUES" --screen-guests
"$PYTHON" extension_mix.py --cues "$CUES" --handoff "$HANDOFF"
"$PYTHON" extension_qa.py --models "$MODELS"
"$PYTHON" extension_mix.py --cues "$CUES"
```

All files stay in `../.context/ten/`. Exclude this entire `.context/` directory from Git. Run a single generator at a time. A repeat invocation checks completed take hashes and their source plans before resuming. The `--episodes` option selects an episode subset. The final check across all four episodes produces `verification.json` and `SHA256SUMS` beside the eight public master files. Never include other files in the release.

`extension.py` rebuilds the normal role profiles, including the centering calculations, with only Episodes 11–80. It also drops source text matching any target turn, script or card. The Episode 29 吕秀才 prompt and Episode 42 燕小六 prompt were chosen after the delivery trials described above. 邢育森 and 小米 have single independent clips. The shorter Episode 29 姬无命 clip and two 窦先生 examples are separately screened with the aligner and have explicit duration or boundary exceptions. Only 窦先生 uses a same-episode reference. Scene 7 uses Scene 9 audio and his other scenes use Scene 7 audio. Each target is checked for identical words, script line, scene and overlapping time. The mixer reads only generated takes. `extension_qa.py` compares a deterministic selection of synthetic solo turns to separate labeled examples, with all prompt lines and overlapping examples excluded. It reports diagnostics for further review.