# 同福客栈 · 章回录

Play a low-poly 3D staging of Episodes 1–10 locally in a WebGL 2 browser. Node 22+ runs the local server. The player uses Three.js and loads Tweakpane on demand. Playwright Core is used for browser checks.

See [Episodes 3–6](RECONSTRUCTION.md) for the working upper floor and [Episodes 7–10](LATER.md) for new action references, timing decisions and instructions to assemble the ten-episode synthesized public edition.

[Movement library and camera audit](BLOCKING.md) · [Content credits and references](#content-credits-and-references) · [Public theatre](https://wlwz.yufeng.place/) · [Episode workflow and Cloudflare release guide](PRODUCTION.md)

The public version plays synthesized dialogue only. Local playback retains both soundtracks.

**Press the backtick or tilde key** during an episode to open 配音调音台. On touchscreens choose 演出设定 → 配音调音台. Use 循环本句 to repeat the current or next spoken line. Close the panel to continue. Changes persist in this browser across episodes. 复制参数 copies the settings as JSON.

The default 低保真 preset adds 7-bit sample reduction at 10 kHz over the existing compressed dub. 质感 controls bit depth, sample rate, mix, saturation and level. 均衡 shapes the tone and 压缩 adjusts dynamics. 还原 B restores the earlier voice treatment. 对讲机 gives a narrower, radio-like sound. 旁路 bypasses live effects, leaving the encoded dub and output level. The original soundtrack stays unaffected. See [production notes](PRODUCTION.md#dialogue-audio).

```sh
cd theatre
npm ci
npm test
npm start
```

Open the [series menu](http://127.0.0.1:4181/) to browse playable episodes (已上演) or search all 80 titles by number or keyword (全部回目). Use ← / → to switch lists. Each episode remembers your position in this browser when local storage is available. Choose 回目总览 from the title or pause screen to return.

Open [Episode 2](http://127.0.0.1:4181/?ep=2) or [Episode 2 in portrait](http://127.0.0.1:4181/?ep=2#portrait). Run the [pixel tests](http://127.0.0.1:4181/renderer-check.html) to check vertex snapping, texture mapping and dithering.

For Episode 1 open the [3:4 portrait player](http://127.0.0.1:4181/?ep=1#portrait) or the [widescreen player](http://127.0.0.1:4181/?ep=1). Set `PORT` to change the loopback port. The timeline uses the source recording's timecodes. Playback starts at 01:29 with the first dialogue cue and finishes at 43:28, before the closing credits.

| Control | Action |
| --- | --- |
| P or 演出设定 → 画幅 | Switch the framing, keeping the current time |
| ↑ / ↓ and Enter | Choose and confirm a command or scene |
| Space or click during the performance | Play or pause |
| Left / right arrow | Seek five seconds |
| 合成配音 / 原声 | Switch the local reference-conditioned dub and the original recording at the current time |
| 选择场次 | Select a scene by its original screenplay number |
| 客栈地图 | Open the cutaway, switch floors and click a room with a scene to jump there |
| Drag / scroll / R | Orbit, zoom, reset |
| 运镜 / 定机 | Switch between directed shots and the base camera |
| Escape | Pause, resume, or leave a submenu or the floor view |

## 客栈擂台

During playback the speaker appears on the red nameplate above the dialogue window. 演出设定 → 字幕 cycles through 对话框, 电影字幕, 气泡 and 关. The browser remembers your choice. Short pauses in the regular dialogue window hold the previous card for up to 850 ms. The timed games always show the full dialogue window with the original cue boundaries.

Open a [bubble-mode preview](http://127.0.0.1:4265/?ep=6&at=734&cc=bubble#portrait) and press play. `cc=bubble` applies to the link until you change the setting. Bubbles track animated heads. The camera can switch sides or widen if someone moves out of the shot. A shared line uses a single bubble with multiple pointers. Large choruses use up to four visible representatives, and voice-over cards have no pointer. Pausing for the menu or map hides the bubble.

With the preview running, `PORT=4265 npm run audit:bubbles` samples the start, midpoint and final millisecond of every cue in three viewport sizes. Set `HZ=25` to request denser sampling. `PORT=4265 npm run preview:bubbles` renders the local MP4 with the public synthetic soundtrack.

Choose 客栈擂台 from the title or pause menu. The links below open the game selector with a mode highlighted. Press Enter to begin. Each round has six questions, three shuffled answers per question and one coin for each correct answer. Use 1–3, arrows and Enter, or tap a choice. Replays do not add coins. Escape or 退场 restores your original position. Scores last for one round. The excerpts can reveal later scenes.

| Mode | Episode 1 | Episode 2 |
| --- | --- | --- |
| 台词接招 · supply the next line | [The innkeeper asks Old Xing to stay](http://127.0.0.1:4181/?ep=1&game=reply) | [Xiaobei challenges the morning chores](http://127.0.0.1:4181/?ep=2&game=reply) |
| 客栈问答 · recall a detail | [The bride and the ferryman](http://127.0.0.1:4181/?ep=1&game=recall) | [Guazi seasonings and the new house rules](http://127.0.0.1:4181/?ep=2&game=recall) |

[games.js](games.js) holds the hand-written questions. Each scene and line number is paired with an exact broadcast caption to disambiguate multi-card turns. For a reply, stop 300 ms before the target cue, show the preceding line and offer the actual reply alongside two invented options. Use 听下句 after grading to play the answer. For a recall question, play through the evidence before asking. In the ferry scene the excerpt deliberately runs from the rooftop to the hall so the player hears both interpretations of the same act. Run npm test after updating either episode snapshot to catch moved or changed cues.

## Episode 2 · 掌柜的慰问装病者 跑堂人收拾寻衅女

The performance starts at 00:09.000 and runs to 41:49.940. The main broadcast skips the DVD-only first scene. The original scene numbers 2–19 remain visible, including the silent 捉贼记 interlude. All 921 timed captions are included. The scene selector uses script numbers, so 19 is the last scene number and there are 18 selectable scenes.

`stage2.js` places actors on the shared plan. `props.js` stages the quilt, stretcher, basin, letter, lantern, dropped blade and other action props. Try 00:28, 01:05, 15:49, 26:24 and 34:04 to compare the close-ups, bedroom poses and courtyard action. Dialogue uses shared formations and selected action beats. Some changes of position are cuts. The interlude is abbreviated.

Local outputs include the [58-second reel](.cache/episode-2.mp4), [face comparison](.cache/face-study.png) and [Episode 2 listening page](../voices/data/episode-2.html). These generated files are ignored by Git.

## Episode 1 performance review

The episode snapshot has speaker directions and reactions. There is no separate emotion track in these inputs. `motion.js` uses these annotations and punctuation for emphasis, questions and response timing. Gestures start before speech and settle after it. The recording provides the physical timing for selected beats. Every channel is sampled directly at the playhead, including when stepping backward.

| Source time | Review point |
| --- | --- |
| 01:34–01:55 | The tug, hesitation, smile and raised hand at the entrance |
| 13:33.61–13:40 | Staggered stair descent and the lead clearing the landing |
| 14:58.48–14:59.12 | Pressure-point wind-up and contact |
| 17:22.76–17:32 | Run through the open aisle, counterattack, recoil and landing |
| 24:49.92–24:50.85 and 24:56–24:57.66 | Two close shots of the blink replies while the body remains fixed |

The paths are choreographed for the supplied episode. Separate marks and timed exits preserve clearance. The test suite samples the distance between actor centers every 40 ms, with a 0.95-unit minimum for actors within 1.35 vertical units. This is a blocking check. It cannot guarantee that all garment triangles, props or fingers stay separate. Dialogue formations can change across cuts. 王公子's profile is too indistinct for an eye patch.

## Layout

[JOYFULV’s 2022 set study and both plans](https://www.bilibili.com/opus/646022266046382117) guided the reconstruction. The model faces east at the top of the initial plan. World X increases toward the right (south), Z toward the bottom (west), Y upward. The hall center is the origin. A roughly 14 × 12 unit hall and a 3.36 unit stair rise establish an estimated scale.

The door on the right opens to the lane opposite 怡红楼. The counter stands on the left. The two stair flights turn behind the wine jars. The kitchen connects to the hall, courtyard and men's quarters. The well is left of the mill. Episode 1 video frames informed the signs, lanterns, costumes and props.

The second floor follows the author's hypothetical story layout over the kitchen and dormitory. The rooftop is a separate shooting surface. The studio's duplicate rooms, crew positions, jail and control room are omitted. Peripheral rooms are simplified. This is an interpretation of relative positions, with extra clearance for cameras and actors.

## Portrait photography

The opening cuts between the speakers on their lines. The camera tightens at the change in tone and pulls back for the call for the abacus. Later scenes mix close shots with wider views of the action. Select 定机 to see the set from the base camera. The floor plan always uses the available window.

`cinema.js` frames the eye line and applies the signed 4 × 4 dither. The 3:4 world renders at 180 × 240. `psx.js` snaps projected coordinates and supplies affine, nearest-sampled textures with per-vertex lighting. A separate canvas draws outlined Chinese subtitles at 12 pixels per character before nearest-neighbour enlargement. Move the pointer for the pause command. Pause to seek or open the settings.

## Timing and performance

- `episode.js` reads the worktree's `content-output/episodes/<ep>/clean-match/` once at startup. It joins the tagged SRT to the script by line ID. This version was checked against commit `4a259d6` (978 and 921 cues). Unmatched lines remain in the source. Episode 1 scenes 2 and 28 and Episode 2 scene 10 use estimated cuts in subtitle gaps.
- `server.js` checks `EP1_VIDEO` or `EP2_VIDEO`, the corresponding worktree recording, then the main checkout's ignored video. With ffmpeg available it copies the existing Opus stream into the ignored local `.cache/` directory. The public export includes cropped textures and synthesized audio. The full recordings stay local. Without audio the player advances on a local timer.
- `stage.js` samples positions, props, camera marks and selected actions from episode time. The relay, chase, confrontation, pressure-point strikes, kitchen and laundry scenes have specific staging. Other exchanges reuse dialogue formations. The montage is an abbreviated visual interpretation over its original time span.
- `portraits.js` locates ten faces and four costume swatches in the supplied 600 × 480 Episode 1 recording. 燕小六 comes from the Episode 2 recording at 34:07.6. FFmpeg crops the measured frames to 96 × 128 local landmark sources under `.cache/`. The crop coordinates are specific to this source. 王公子 appears briefly in profile at a distance and has the least detail. Without the recording, the actors use a simple procedural face.
- `actors.js` constructs the articulated bodies, robe folds, hair ornaments and faceted face geometry. The adult bodies are roughly seven heads tall. `player.js` combines speaker turns, punctuation and directions with blinks, gaze and head motion. Some longer turns cut to a closer lens.
- The [voice pipeline](../voices/README.md) supplies the optional episode dub under `voices/renders/`. The player starts on that track when available. The opening-only preview switches back at 01:55 if the full mix has not been built. The full dub follows 25 Hz energy values for mouth movement, with no phoneme track. Original playback uses cue activity. Restart the server after rebuilding audio.
- `model.js` and `set.js` generate geometry and texture maps locally. The renderer uses a low internal resolution, nearest-neighbour scaling, faceted shading and ordered dithering with five bits per channel.

Run `npm test` after an alignment update. The tests cover cue resolution, scene bounds, speaker projection in the base 16:10 camera, mark clearance, reproducibility when seeking, the blink signals and selected action paths. They cannot detect all occlusion, hand contact or costume clipping. Check the line-number and time-based staging in `stage.js` when cues change.

## Content credits and references

### The show and the screenplay

This unofficial staging adapts [《武林外传》 (*My Own Swordsman*, 2006)](https://tv.cctv.com/2012/12/03/VIDA1354531513618469.shtml). CCTV credits director 尚敬 and writers 宁财神 and 程娇娥. The original cast and crew created the performances, costumes and sets seen in the series.

- **Dialogue and action.** More than 30 [Baidu Tieba contributors](https://tieba.baidu.com/p/232817165?see_lz=1) transcribed all 80 episodes in 2007 from the mainland and Taiwan DVDs. The [audited screenplay](../content-source/README.md) supplies episode titles, speakers, stage directions, reactions and DVD-only material. The scene menus and quiz questions use the project's line-by-line alignment.
- **Timing and images.** CCTV 电视剧’s [Episode 1](https://www.youtube.com/watch?v=8rcFoN1Ding) and [Episode 2](https://www.youtube.com/watch?v=IstU4uhe6fQ) provide the spoken wording, subtitle timings, camera and movement references. Face textures and costume swatches come directly from frames of those performances. The menu previews show the resulting 3D staging.
- **Voices.** The [recordings catalogued here](../video/video_meta.json) supply the performers’ voice references. The [local voice workflow](../voices/README.md) uses MLX Audio with the MLX community builds of [Qwen3 ForcedAligner](https://huggingface.co/mlx-community/Qwen3-ForcedAligner-0.6B-bf16) and [Qwen3 TTS Base](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit) from the [Qwen team](https://github.com/QwenLM/Qwen3-TTS). The public player uses synthesized dialogue. The original soundtrack stays local.

### The inn and its inhabitants

**[JOYFULV’s study and two floor plans](https://www.bilibili.com/opus/646022266046382117)** guided the [inn layout](#layout), including the turn of the stairs, the kitchen’s connection to the courtyard and the hypothetical upstairs rooms. The dimensions and camera clearances are estimates for this staging.

**[Crazy-MT’s tongfu-inn-3d](https://github.com/Crazy-MT/tongfu-inn-3d)** is an earlier Three.js staging of the same show. It provided an example of presenting whole episodes as an interactive diorama. This project's geometry, menu artwork, scene blocking and quiz logic were built here.

**[Miles Buckle (@milesbuckle.exe)](https://www.instagram.com/milesbuckle.exe/)** provided the visual inspiration for the angular heads, photographic face textures, warm lighting and outlined subtitles. His [Kill Screen interview](https://www.killscreen.com/miles-buckle-games-you-cant-play/) discusses adapting photographs to low-polygon models. Blue Rose Team’s [*Twin Peaks: Into the Night*](https://www.youtube.com/watch?v=nvii7t61BM4) is a related example of translating live-action television into a PlayStation-era game.

| Game reference | What it informed |
| --- | --- |
| [Suikoden II title screen via MobyGames](https://www.mobygames.com/game/4854/suikoden-ii/screenshots/playstation/44853/) | Framing the menu against a single view of the inn |
| [Vagrant Story gallery via RPGFan](https://www.rpgfan.com/gallery/vagrant-story-screenshots/) and [developer interviews via Shmuplations](https://shmuplations.com/vagrantstory/) | Compact command windows, economical silhouettes and camera angles |
| [Mega Man Legends interviews via Shmuplations](https://shmuplations.com/rockmandash/) | Changing facial expressions by redrawing eye textures |
| [PlayStation’s Tekken 3 retrospective](https://blog.playstation.com/archive/2017/06/08/extended-play-how-tekken-3-made-everybody-love-kung-fu-fighting/) | Studying recorded movement to time poses, strikes and landings |

### Lettering and graphics

- **Type.** TakWolf’s [Fusion Pixel 12px Simplified Chinese](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) builds on [Ark Pixel](https://github.com/TakWolf/ark-pixel-font). The [bundled notices](fusion-pixel-LICENSES.txt) also credit Cubic 11 and Galmuri. The title and signs use local Chinese brush fonts.
- **Live controls.** [Tweakpane](https://github.com/cocopon/tweakpane) by cocopon powers the sound panel. The export includes its [MIT license](tweakpane-LICENSE.txt).
- **Rendering.** [Three.js](https://threejs.org/) powers the scene. The export includes [its license](https://github.com/mrdoob/three.js/blob/r170/LICENSE). The [PSX-SPX GTE](https://psx-spx.consoledev.net/geometrytransformationenginegte/), [GPU](https://psx-spx.consoledev.net/graphicsprocessingunitgpu/) and [video memory](https://psx-spx.consoledev.net/dev/ps1/gpu/video-memory-vram/) documentation informed coordinate snapping, colour depth and the 4 × 4 dither. [Rodrigo Copetti’s architecture guide](https://www.copetti.org/writings/consoles/playstation/) and the [PSn00bSDK graphics tutorial](https://www.breck-mckye.com/psnoobsdk-docs/chapter1/2-graphics.html) explain the hardware pipeline.
- **Texture mapping.** [Daniel Ilett’s affine interpolation tutorial](https://danielilett.com/2021-11-06-tut5-21-ps1-affine-textures/) informed the clip-space calculation in [psx.js](psx.js). [Pikuma’s rasterization article](https://pikuma.com/blog/how-to-make-ps1-graphics) illustrates how polygon size affects distortion.
- **Renderer comparisons.** [codedgar/three-psx](https://github.com/codedgar/three-psx), [picpakcode/ps1-three](https://github.com/picpakcode/ps1-three), [Haunted PSX Render Pipeline](https://github.com/pastasfuture/com.hauntedpsx.render-pipelines.psx) and [MenacingMecha’s Godot demo](https://github.com/MenacingMecha/godot-psx-style-demo) were reference projects. The player uses its own shaders.

<details>
<summary>Further references and related work</summary>

These links document the wider context for the production. Some were available only through listings or excerpts.

- **Other inn reconstructions.** [花小虎子’s render](https://www.bohaishibei.com/post/26276/), 凹凸赛克’s [LEGO hall and streets](https://www.bilibili.com/video/BV14Y411E74z/), [courtyard](https://www.bilibili.com/video/BV1DT4y1r7c9/) and [design process](https://news.mydrivers.com/1/825/825301.htm), [人不中二’s 7 Days to Die prefab](https://www.7risha.com/10875.html), [小某MOC’s LEGO inn](https://www.heroeslug.com/2023/03/25/%E3%80%90%E5%B0%8F%E6%9F%90moc%E3%80%91%E4%BD%9B%E7%B3%BB%E4%B8%A4%E5%B9%B4%EF%BC%8C%E7%BB%88%E4%BA%8E%E5%AE%8C%E6%88%90%E4%BA%86%E4%B9%90%E9%AB%98%E7%89%88%E5%90%8C%E7%A6%8F%E5%AE%A2/), [MakerWorld’s printable hall](https://makerworld.com.cn/zh/models/945497-wu-lin-wai-chuan-tong-fu-ke-zhan-da-ting-liang-den) and the [mobile game](https://game.xiaomi.com/gamePost/62244960).
- **Fan continuations.** [李江清丶’s Episode 82](https://news.mydrivers.com/1/1095/1095505.htm), [墨小郎’s Episode 85](https://www.bilibili.com/video/BV1cBx36TEEK/), [文汇报’s coverage](https://m.gmw.cn/2026-12/16/content_39156556.htm) and [audience commentary on SMZDM](https://post.smzdm.com/p/anv9rw5p/).
- **Dialogue research.** Yue, Song, Cheng and Hu’s [SwordsmanImp](https://aclanthology.org/2024.ccl-1.98/), [full paper](https://arxiv.org/html/2404.19509v2) and [research repository](https://github.com/sjtu-compling/llm-pragmatics).
- **Screenplay and animation.** [Generating Animations from Screenplays](https://arxiv.org/pdf/1904.05440), [Script2Screen](https://arxiv.org/html/2504.14776v2), [Mind-of-Director](https://arxiv.org/pdf/2603.14790), [Nothing, Forever](https://en.wikipedia.org/wiki/Nothing,_Forever) and [The Batch’s reporting](https://www.deeplearning.ai/the-batch/ai-generated-sitcom-nothing-forever-booted-from-twitch).
- **Reporting on voice and adaptation rights.** [凤凰网](https://tech.ifeng.com/c/8Z0vR6U7jkC), [北京日报](https://news.bjd.com.cn/2025/12/31/11496647.shtml), [证券时报](https://www.stcn.com/article/detail/3731919.html) and [新华社](https://www.news.cn/tech/20260112/fa16ad780d114e1e884c089e343bcf47/c.html).

</details>
