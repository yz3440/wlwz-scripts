# 武林外传 · Script & Subtitle Studio

Dense **Rail + Roll** studio (built on React 19, TypeScript, Vite, Tailwind CSS v4, Base UI, Hugeicons, and Zustand, modeled after `every-building`) backed by a local Python server that connects raw OCR subtitles, clean SRTs, audited screenplays, and frame-accurate video timestamps.

## Quick Start

1. Build the frontend once (or run Vite dev server for HMR):
   ```bash
   cd srt-video-check && npm install && npm run build
   ```
2. Start the backend server from the repository root:
   ```bash
   .venv/bin/python srt-video-check/server.py
   ```
3. Open `http://127.0.0.1:8765/` in your browser.

For live frontend development with HMR (proxies `/api` and `/video` to port `8765`):
```bash
cd srt-video-check && npm run dev
```

## Four Studio Stages

1. **Episodes (`/episodes`)** — Progress catalog for all 80 episodes (`VID`, `OCR`, `SRT`, `SCR`, `LINK`, `TS`) with one-click jump into any stage.
2. **Subtitles (`/ep/:ep/subtitles`)** — Workflow A: inspect raw OCR vs. cleaned SRT diffs inline, nudge exact frame boundaries (`±40ms`), split/merge/delete cues, restore deleted raw OCR clusters, and save directly to `content-output/episodes/<ep>/subtitles.srt`.
3. **Align (`/ep/:ep/align`)** — Workflow B: run the recursive auto-matcher live, inspect the 6-point Verification Gate (`Schema`, `Orphans`, `Untagged`, `Order`, `LowSim`, `Parity`), split multi-speaker bleed cards, link SRT cues to exact screenplay `lineId`s with one click, and atomically write `clean_match/{subtitles_with_id.srt, script_w_id.json, script_timestamped.json}` with guaranteed SRT text parity.
4. **Script (`/ep/:ep/script`)** — Connected **Timestamped Screenplay**: watch the video while the screenplay follows along in real time, click any line's timestamp pill to seek the video, edit lines in 4-file lockstep (`scene_<n>.json`, `scene_<n>.txt`, `script.txt`, `community-scripts-audited.txt`) with schema validation, and export `ep<N>_script_timestamped.json`.
