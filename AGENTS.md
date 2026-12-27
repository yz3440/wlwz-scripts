# 武林外传 Script & Subtitle Processing Guide (`AGENTS.md`)

This repository aligns community-transcribed screenplays (all 80 episodes of *武林外传*) with frame-accurate OCR subtitles extracted from the official CCTV YouTube videos.

**Canonical split of truth:**
- **Video audio & hardcoded subtitles** are canonical for *what was actually spoken* and *exact timing*.
- **Audited screenplay** is canonical for *punctuation, speaker attribution, stage actions, and DVD-exclusive cut scenes*.

Use `.venv/bin/python` for all Python scripts (has `cv2`, `pysrt`, `jsonschema`, `zhconv`). `ffmpeg` is available for extracting verification frames or audio clips from `video/episode-<ep>.webm`.

---

## Context Pointers

Load these files only when working on the corresponding branch:
- **Editing or validating `scenes/scene_<n>.json`** → `src/utils/parser.py` (authoritative `normal_scene_schema`, `cutscene_schema`, `validate_scene_script_json()`, `find_missing_parts()`, and action/speaker-action/reaction rules).
- **Running consolidation or script–subtitle alignment** → `src/c2_match_episode_scripts_with_subtitles.py` (line ID generation `ep<ep>-s<scene>-l<line>`, `textToMatch` cleaning, recursive matcher).
- **Clustering raw OCR (`subtitles.tsv`) into `subtitles.srt`** → `subtitle-cluster/1_cluster.py` and `subtitle-cluster/2_clean_up_srt.py`.
- **Cropping video frames to verify OCR or speaker identity** → `video/video_meta.json` (`subtitle_boundingbox` and `viewport_boundingbox` per episode).
- **Running frame-level OCR for a missing `subtitles.tsv`** → `src/b2_ocr_subtitles.py`.
- **Visual human review UI & backend** → `srt-video-check/README.md` (run `.venv/bin/python srt-video-check/server.py` to auto-load video, clean/raw SRT, raw-vs-clean diff, and screenplay, and save directly to disk).

---

## Core Invariants

1. **Lockstep screenplay sync.** Every screenplay edit updates all four upstream layers together in the same change:
   1. `content-source/community-scripts-audited.txt`
   2. `content-output/episodes/<ep>/script.txt`
   3. `content-output/episodes/<ep>/scenes/scene_<n>.txt`
   4. `content-output/episodes/<ep>/scenes/scene_<n>.json`

   After the final screenplay edit for an episode, regenerate `episodes/<ep>/script.json` and `script_w_id.json` **before** finalizing `subtitles_with_id.srt`. Adding or removing any `line` object shifts every subsequent `l<n>` ID in that scene; re-verify every `lineId` in every edited scene after regeneration.

2. **Preserve DVD cuts.** The community screenplay includes scenes and lines from the 20-disc Taiwan DVD release that were cut in the mainland CCTV broadcast (e.g., Ep 2 Scene 1). Keep cut scenes and lines intact in the screenplay as unmatched entries; delete screenplay text only when it is a genuine transcription/parsing error.

3. **Canonical output directory.** Write finalized per-episode outputs to `content-output/episodes/<ep>/clean_match/` (`script_w_id.json` and `subtitles_with_id.srt`). (Legacy Ep 1–3 currently use `clean-match/`; use `clean_match/` for all new work unless standardizing legacy folders.) Remove temporary `matching/` directories and any scratch files in `subtitle-cluster/` before finishing.

4. **SRT text parity.** `clean_match/subtitles_with_id.srt` with trailing `[ep<ep>-s<scene>-l<line>]` tags stripped must be byte-for-byte identical in timestamps, indices, and subtitle text to `content-output/episodes/<ep>/subtitles.srt`. Fix every residual OCR error in **both** files.

---

## Workflow A: Raw OCR (`subtitles.tsv`) → Clean `subtitles.srt`

Run this workflow when `content-output/episodes/<ep>/subtitles.srt` does not yet exist (check disk first).

1. **Confirm `subtitles.tsv` exists.** If missing (e.g., Ep 50), run `src/b2_ocr_subtitles.py` for that episode first.
2. **Cluster raw frames.** Cluster `episodes/<ep>/subtitles.tsv` using the logic in `subtitle-cluster/1_cluster.py` (parse TSV by splitting on `\t`—never default `csv.DictReader` quoting, because unescaped `"` in OCR output silently truncates the rest of the episode—strip symbols, convert Traditional → Simplified via `zhconv`, cluster consecutive frames with similarity ≥ 0.8, select mode text per cluster). Keep scratch output out of tracked paths (use `/tmp` or delete before committing).
3. **Script-assisted OCR cleanup.** Cross-check the clustered SRT sequentially against `episodes/<ep>/scenes/scene_*.json`:
   - Delete non-subtitle OCR noise (single stray characters, random alphanumerics, credits/watermarks, brief fade-in/fade-out garble, background porcelain/lantern/sleeve false positives).
   - Fix OCR homoglyph/homophone errors (e.g., `珠的`/`跌的` → `铁的`, `开姶吧` → `开始吧`, `吩附` → `吩咐`, `啍` → `哼`, `千` → `干`, `刃` → `刀`, `自` → `白`, `学` → `掌`, `拾` → `抬`, `淮备` → `准备`, dropped leading `一`/`二`, leading dash artifacts like `一咋` → `咋`).
   - Restore single ASCII spaces between clauses where CCTV's hardcoded subtitle displays a visual gap that OCR swallowed, keeping CCTV's punctuation-free style intact.
   - Verify every ambiguous line, dropped character, 1–2 frame real-vs-noise candidate, or screenplay divergence directly against the video frame (see **Video Frame Verification**) because CCTV's hardcoded text and actor delivery occasionally diverge from the community script.
4. **Merge and format.** Merge consecutive identical-text split-cluster fragments (typically ≤ 350 ms gap) while keeping distinct spoken turns or repeated beats (especially two consecutive speakers saying the same line) separate directly in the SRT, stripping any temporary `REP` markers before saving. Format with sequential integer indices `1..N`, exact integer-ms `HH:MM:SS,mmm --> HH:MM:SS,mmm` timestamps, and single blank lines between entries.
5. **Save** to `content-output/episodes/<ep>/subtitles.srt`.

**Completion criterion (Workflow A):** `episodes/<ep>/subtitles.srt` parses cleanly with `pysrt`, has strictly sequential integer indices `1..N`, non-decreasing timestamps, zero leftover `REP`/OCR-noise tokens, and every low-similarity entry has been verified against the screenplay or video frame.

---

## Workflow B: Screenplay Audit & Script–Subtitle Matching → `clean_match/`

Run this workflow to produce or audit `episodes/<ep>/clean_match/` once `episodes/<ep>/subtitles.srt` exists.

### Step 1: Pre-Match Screenplay Lint
Before running the matcher, inspect `episodes/<ep>/scenes/scene_*.json` for structural issues:
- Run `validate_scene_script_json()` and `find_missing_parts()` (ignoring `本回完` / `前八十回完`) from `src/utils/parser.py` on every scene.
- Fix punctuation-only or empty `line` entries (move sentence punctuation before parenthetical actions).
- Check `action` entries containing `：` and `line` entries containing `（`/`）` for trapped dialogue or leaked stage directions.
- Check speaker names against the **Screenplay Editing Conventions** below.
Apply all fixes in **lockstep**.

### Step 2: Consolidate & Initial Match
Run `src/c2_match_episode_scripts_with_subtitles.py` (consolidate scenes = `y`) for `<ep>` to produce `episodes/<ep>/script.json` and initial `episodes/<ep>/matching/{script_w_id.json, subtitles_with_id.srt, subtitles_with_id.log}`.

### Step 3: Exhaustive Cross-Check & Common-Sense Audit
Use `subtitles_with_id.log` as a starting checklist only—it catches missing tags and backward jumps, while the audit below catches wrong-speaker **bleed**, off-by-one shifts, and residual OCR errors. Inspect **every** item across these six classes:

1. **Missing matches & order violations** from `subtitles_with_id.log`.
2. **Low-similarity matches:** compute character coverage (`SequenceMatcher` matched characters ÷ `len(srt_text)`, spaces removed) for every SRT entry against its matched `textToMatch`, and inspect every entry below `0.75`. This catches:
   - **Residual OCR typos** in `subtitles.srt` → fix in both `subtitles.srt` and `subtitles_with_id.srt`.
   - **Wrong-speaker bleed** (the matcher frequently snaps short lines like `然后呢`, `不会的`, `这是个窗户`, `找啥呢`, or repeated lines like `我错了还不行吗` onto an adjacent speaker's line) → reassign to the exact `lineId` whose speaker actually said it.
   - **Script word errors** (community script diverges from actual spoken line, e.g., `再来一遍` vs `再来一次`, `当武林盟主` vs `当选武林盟主`) → verify against video audio/subtitle and update screenplay in **lockstep**.
3. **Sandwiched unmatched screenplay lines:** inspect every screenplay `lineId` that has no SRT pointing to it when both surrounding lines *are* matched. Distinguish between:
   - **True DVD cut / unspoken line** → leave unmatched in the screenplay.
   - **Misattributed SRT line** (the SRT line was absorbed into a neighbor's `lineId`) → correct the SRT `lineId`.
   - **Wrongfully merged identical-text turns** (e.g., Speaker A says `寡妇刀。` and Speaker B echoes `寡妇刀？`, but Workflow A clustering merged both subtitle cards into one cue, making Speaker B's line look like an unmatched DVD cut) → inspect raw `subtitles.tsv` frame timestamps (and video/audio) to recover the exact gap between the two cards, split the entry in **both** `episodes/<ep>/subtitles.srt` and `subtitles_with_id.srt`, reindex `1..N`, and map each cue 1-to-1 to its speaker's `lineId`.
   - **Over-fragmented single-speaker line** (brief mid-sentence `speaker-action`s split one continuous spoken sentence into multiple `line` objects, e.g., `有酸死的` / `（看大嘴）` / `还有撑死的…`, so one longer CCTV subtitle card spans across `line` boundaries and leaves an earlier fragment falsely unmatched) → consolidate the continuous speech into one `line` object and move the glance/gesture into a single `speaker-action` before/after it in **lockstep**, regenerate `script_w_id.json`, and carefully shift every subsequent `l<n>` tag in that scene.
   - **Missed subtitle (OCR drop)** (e.g., `啊`, `哇`, `嗯`, or a full line like `你听明白了吗` over high-contrast/striped clothing where PaddleOCR output `None` for every frame) → check the **actual video frames** (not just `subtitles.tsv`) across the timestamp gap, and if visually present, insert the exact frame-bounded cue into both `episodes/<ep>/subtitles.srt` and `subtitles_with_id.srt` and reindex `1..N`.
4. **Multi-speaker subtitle cards (`bleed`):** when one CCTV subtitle card combines two consecutive speakers' turns (e.g., `回来 这是小忙吗` or `对对 福如东海 寿比南山`), split it into two sequential SRT entries at the speaker transition (verify midpoint timing against video/audio if needed) so each entry maps 1-to-1 to its own `lineId` and speaker. Update `episodes/<ep>/subtitles.srt` identically and reindex `1..N`.
5. **Missing spoken lines in the screenplay:** when an SRT entry is genuinely spoken in the video (confirm speaker from context or video frame) but absent from the screenplay—including shouted moves (`葵花点穴手`, `葵花解穴手`, `排山倒海`) that were recorded only as `speaker-action`—add the `dialog`/`line` in **lockstep** across all 4 screenplay files.
6. **Non-dialogue subtitles** (insert song lyrics not performed by a character, title cards, end credits): verify audio first—if the characters themselves are singing (e.g., Ep 6 daydream duets), promote the lyrics into concrete `dialog` with `speaker-action: "唱"` in lockstep and match them; keep truly non-character lyrics/cards untagged and note them in the episode summary.

**Alignment ↔ SRT feedback loop:** Workflow B routinely exposes SRT defects invisible during standalone Workflow A cleaning—especially wrongfully merged identical-text turns across two speakers, multi-speaker cards, and residual OCR typos. Treat every such finding as a trigger to loop back to `subtitles.tsv` / video frames / audio, fix `episodes/<ep>/subtitles.srt` and `subtitles_with_id.srt` together (preserving byte-for-byte parity), reindex `1..N`, and re-run the Verification Gate.

Whenever Step 3 modifies any `scenes/scene_<n>.json`, regenerate `script.json` and `script_w_id.json` and re-verify every `lineId` in every modified scene.

### Step 4: Verification Gate (Must Go Green)
Run a deterministic verification script against `episodes/<ep>/` before promoting `matching/` → `clean_match/`. Every check below must pass:
- **Schema green:** every `scenes/scene_*.json` passes `validate_scene_script_json()`.
- **Lockstep green:** every edited line matches across all four **lockstep** screenplay files, and `script.json` + `clean_match/script_w_id.json` match the current `scenes/scene_*.json`.
- **Zero orphans:** every spoken SRT block ends with `[ep<ep>-s<scene>-l<line>]` and every tag resolves to an existing `lineId` in `clean_match/script_w_id.json`.
- **Monotonic order:** `(ep, scene, line)` is monotonically non-decreasing across all tagged SRT blocks.
- **Speaker & semantic audit green:** every SRT block with `< 0.75` coverage against its matched `textToMatch` has been verified as an intentional wording/particle variant (e.g., `咋的啦`/`咋的了`, `算账`/`算帐`) with the correct speaker—zero unverified mismatches remain.
- **SRT parity & hygiene green:** stripping `[ep...]` tags from `clean_match/subtitles_with_id.srt` matches `episodes/<ep>/subtitles.srt` exactly; sequential integer indices `1..N`; zero `REP` markers or residual OCR junk; `matching/` directory removed.

---

## Screenplay Editing Conventions

- **Standardized words:** replace dialectal pronoun `额` → `我`; replace interjection `恩` → `嗯`; normalize `哦` → `噢` when matching spoken/audited usage.
- **Spoken martial arts moves:** split shouted moves into a spoken `line` plus a descriptive `speaker-action` (e.g., `line: "葵花点穴手。"` + `speaker-action: "点住小郭"`).
- **Trapped dialogue in actions:** pull spoken text out of `action` descriptions (e.g., `（大嘴娘给大嘴刺字，李大嘴：娘娘娘...）` → separate `action` + `dialog`; inner voice `（小贝内心：...）` → `speaker: "莫小贝"`, `speaker-action: "画外音"`, `line: "..."`). Leave non-dialogue `action` colons intact (e.g., `字幕：一个月后`, `音乐响起：...`).
- **Parentheses inside `line`:** move stage directions (and unsubtitled laughter like `哈哈哈哈…`) out into `speaker-action`/`reaction`/`action`, and place sentence-ending punctuation *before* parenthetical actions (`不信你摸啊……（掌柜摸小郭额头）`). Prefer following what the CCTV subtitle writes over adding parenthetical pronunciation glosses; keep glosses inside `line` only when needed for clarity (e.g., `女红（gong）`, `嘎哈（干啥）`).
- **Bilingual lines translated in Chinese subtitles:** put the Chinese translation in `line` and preserve the spoken English in `speaker-action`, e.g., `line: "我也是。"` + `speaker-action: "读作 me too"` (txt: `吕秀才：我也是（读作 me too）。`), so `textToMatch` aligns with the Chinese subtitle.
- **Speaker naming:** use canonical full names (`白展堂`, `佟湘玉`, `郭芙蓉`, `吕秀才`, `李大嘴`, `莫小贝`, `邢育森`, `燕小六`, `祝无双`, `钱掌柜`, etc.). Remove PDF alignment spaces inside names (`清 风` → `清风`, `老 洪` → `老洪`, `老 人` → `老人`), while preserving `展堂` / `展 堂` as a distinct character from `白展堂` in Episodes 53–56 (see `src/utils/parser.py`). Join simultaneous speakers with `、` (e.g., `吕秀才、李大嘴`), replacing fullwidth commas `，`.
- **Quotation marks in JSON:** replace Chinese quotation marks (`“”`) with ASCII `"` inside JSON dialogue and action strings (`src/utils/parser.py`).

---

## Video Frame Verification

When an OCR character, split boundary, or speaker identity is uncertain, verify directly against the video frame at the SRT midpoint timestamp:
1. Read `subtitle_boundingbox` (`x, y, w, h`) for `<ep>` from `video/video_meta.json`.
2. Extract both the full frame (to identify the speaker) and the cropped subtitle box to `/tmp/` with `ffmpeg`:
   ```bash
   ffmpeg -ss 00:13:00.250 -i video/episode-<ep>.webm -frames:v 1 -y /tmp/ep<ep>_full.png
   ffmpeg -ss 00:13:00.250 -i video/episode-<ep>.webm -frames:v 1 -vf "crop=<w>:<h>:<x>:<y>" -y /tmp/ep<ep>_sub.png
   ```
3. Inspect the saved PNG(s) directly. When a camera cut hides who actually spoke (e.g., reaction shot, off-screen voice, or singing/echo), also extract a short audio clip (`ffmpeg -ss <ts> -t <sec> -i video/episode-<ep>.webm -vn -acodec libmp3lame -y /tmp/ep<ep>_clip.mp3`) and listen directly. Remove `/tmp/` artifacts when done.

---

## Commit Hygiene

- Active work lives on branch `srt-editor` (ahead of `main`). Commit one completed episode at a time (`clean match ep<N>` or `add subtitles ep<N>`).
- Stage all four **lockstep** screenplay files (when edited), `episodes/<ep>/script.json`, `episodes/<ep>/subtitles.srt`, and `episodes/<ep>/clean_match/{script_w_id.json,subtitles_with_id.srt}`.
- Confirm `git status` shows zero leftover `matching/` folders or scratch files in `subtitle-cluster/`.
