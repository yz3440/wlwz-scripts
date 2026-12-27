# Producing a Tongfu episode

For Episodes 3–6, see [reconstruction and checks](RECONSTRUCTION.md). `staged` selects local scripts, audio and menu entries. `released` selects Episodes 1–10 for the public build. The local dub can retain source excerpts. The public workflow verifies each separate synthetic mix and the silence between takes. See [the current release instructions](LATER.md) for the externally verified profile and extension masters.

The [public theatre](https://wlwz.yufeng.place/) runs entirely in the browser. Run the commands below in `theatre/` inside the production worktree. Keep subtitle alignment in its own checkout.

Cloudflare connects `wlwz.yufeng.place` to the production `tongfu-theatre` Worker through a [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). The binding is managed in Cloudflare. Use the public address below for post-deployment checks.

## What runs where

| Stage | Tools | Result |
| --- | --- | --- |
| Inspect | Node 22.18+, `episode.js` | The matched script, subtitle cards, directions and reactions on the broadcast clock |
| Direct | An agent or director reviewing footage and the scene plan | Original blocking, shots, costume choices, scene cuts and questions |
| Voice | Python 3.11 in the root `.venv`, MLX Audio, Qwen on Apple Silicon | Speaker-specific takes in `voices/renders/` |
| Mix | NumPy, SoundFile and FFmpeg | Separate local and public WAVs with 25 Hz jaw tracks |
| Export | Node, FFmpeg and ffprobe | A validated static site in `dist/` |
| Play | Three.js 0.170, WebGL 2, native browser audio | A seekable performance with either game mode |
| Publish | Cloudflare CLI 1.4.0, Workers Static Assets | A single public site. No server process, database or model at runtime |

## Start from a matched episode

Run `npm ci` once. The [voice setup](../voices/README.md#local-build) covers the one-time local model, alignment, dataset and opening-take preparation. Reuse those outputs while the input snapshot matches. The Python tools use the root virtual environment even when launched through npm.

```sh
npm run episode -- 3 plan
```

The plan resolves the pair in `clean_match/` or legacy `clean-match/` and writes `.cache/plan-3.json`. It prints scene locations, timed ranges, speaker counts and missing timings. The plan can be produced for any aligned episode. A scene with no timed cards can be silent action or a DVD cut. Check the recording before deciding. Plan generation never turns a new episode into a release.

## What the director must decide

1. Review each untimed scene and record actual cuts in `episode.js`. Keep the original scene numbers. All player times use seconds from the start of the recording. Python mix metadata uses milliseconds.
2. Sketch the routes on the inn plan. Use the [movement and camera language](BLOCKING.md) to give everyone a continuous route, including people outside the frame. Link the actions to cue IDs, dispatch from `stage.js` and compare the source with rendered frames using `npm run review -- 2`. Run `npm run audit` for both episodes. A random seek must reproduce the same positions, camera, gestures and props. Register any browser modules in `production.js`. Add any new portrait measurements to `portraits.js` and check both framings.
3. Review each speaker's references in `voices/episode.py`. Keep the target line out of its own prompt. Choose the performers for crowd lines in `parts()`. Keep unsupported roles explicitly caption-only. Listen to new takes and the fastest deliveries.
4. Choose six setups and six recall moments in `games.js`. Anchor each to the exact card and line ID. Include the evidence before a recall question and stop before the punchline for replies.
5. Update the supported episode checks in Python and check the map routes in `player.js`. Add a local performance to `staged` in `episode.js`. Reserve `released` for public editions. Each catalog uses the corresponding list and the first line of each episode’s `script.txt`. Optionally save a 384 × 240 frame from the 3D performance as `cover-N.png` in `theatre/`. The menu falls back to the inn artwork. Add episode-specific tests.

## Rebuild an authored episode

```sh
npm run episode -- 2 dub
npm run episode -- 2 verify
npm run episode -- 2 public
npm start
```

Use `dub` to resume individual synthesis, mix the local edition, rebuild its listening page and verify it. Use `verify` alone to run staging, question and local voice checks without synthesis. Use `public` after the solo takes exist. It renders missing ensemble parts, starts from silence, layers generated takes and checks the result. Existing takes are reused. When a prompt or alignment changes, review the saved input snapshot and preserve the previous renders before regenerating.

| Local preview | Public export |
| --- | --- |
| `episode-N-dub.wav` and an original soundtrack selector | `episode-N-public.wav` encoded as `dub-N.mp3`, no source selector |
| Can include original crowd turns and action sounds | Generated ensemble voices and silent action gaps |
| `server.js` serves local files from the production manifest | `build.js` copies browser assets, portraits and playback JSON only, then encodes the public mix |

The one-off 王公子 line in Episode 1 is caption-only online. The public title identifies AI speech. Portraits, dialogue and game answers are public. The source videos, voice prompts, raw takes, local mix, review pages, model weights and manifests stay local.

## Dialogue audio

[The encoder](dub.js) and [audition](../voices/audition.mjs) share a [mono SPU ADPCM encoder](../voices/vag.mjs) based on the PSX-SPX [sample format](https://psx-spx.consoledev.net/soundprocessingunitspu/) and [predictor tables](https://psx-spx.consoledev.net/cdromformat/). All presets use the same encoded source as B. FFmpeg resamples the voice mix to 14,700 Hz, decodes the resulting VAG, and packs it as a 16 kHz mono MP3 at 48 kbps for browsers. The local server and public export start from their respective WAVs. The first run takes about 22 seconds per episode on the development machine. Subsequent runs reuse files in `.cache/` keyed by the source bytes, duration and encoder code.

[The browser effect](dialogue.js) runs on the dub alone. With 还原 B selected, the first play gesture connects the existing audio element to a 100 Hz high-pass filter, boosts at 520 Hz and 2,350 Hz, a 5,250 Hz low-pass filter, a 2.7:1 compressor, oversampled soft saturation and a final 4,450 Hz roll-off. The default 低保真 preset adds [sample-and-hold and bit reduction](crush.js) between saturation and the final filter. If AudioWorklet is unavailable the native Web Audio chain continues. The [Tweakpane controls](mixer.js) share settings across episodes via browser storage, keyed by `tongfu:voice-fx:1`. The original soundtrack and raw voice files stay untouched. Change the graph to retune the sound without synthesizing or re-encoding. The audition applies some processing before ADPCM and matches levels per line, so the live version can differ slightly. Run `node ../voices/audition.mjs` to regenerate the comparison page under `voices/renders/ps1-audition/`.

## Verify and release

```sh
npm test
npm run smoke
npm run build
npm run check
npm exec --yes --package=cf@1.4.0 -- cf deploy ./dist --dry-run
```

The local smoke test needs the preview running in another terminal and installed Chrome. Set `CHROME` to a specific Chrome executable if needed. Playwright Core is a development dependency only. The browser checks start at the last scene, read the audio clock, play a quiz and verify the return position.

The build runs the theatre tests, checks each public voice manifest and PCM gaps, confirms MP3 duration within 150 ms, then checks every file against the [25 MiB asset limit](https://developers.cloudflare.com/workers/platform/limits/). It replaces the prior export after validation. A 48 kbps mono track takes about 14.4 MiB for these episodes. If a future episode exceeds the limit, revisit the audio encoding before publishing.

```sh
npm run deploy
npm run check -- https://wlwz.yufeng.place/
npm run smoke -- https://wlwz.yufeng.place/
```

Deploy uses the [Cloudflare directory deployment](https://developers.cloudflare.com/cf/projects/#deploy-a-static-assets-directory) with the package name `tongfu-theatre`. The remote check compares each public MP3 with the local export and checks the original file URLs return 404. The public host returned HTTP 200 for byte-range requests during testing. Each browser therefore loads one MP3 on first play and seeks within the local Blob. The title downloads no audio. Switching episodes loads a new page. Indexing is discouraged, but anyone with the URL can access the files.
