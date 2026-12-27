# 同福客栈 · Episodes 3–6

Run `PORT=4265 npm start` in `theatre/` with the local recordings and installed dependencies. Open [the menu](http://127.0.0.1:4265/) or jump to a scene below. `at` uses seconds from the beginning of the recording. Append `#portrait` for a phone frame. The original track and the local dialogue mix use the same clock.

| Episode | Play a scene | Chapters | Caption exposures | Silent sketch on the recording clock |
| --- | --- | ---: | ---: | --- |
| 3 | [The knock and entrance](http://127.0.0.1:4265/?ep=3&at=192) | 19 | 1,048 | 读书记, scene 10, 1219–1246 s |
| 4 | [Mother and son](http://127.0.0.1:4265/?ep=4&at=647) | 18 | 1,063 | 寻人记, scene 11, 1207–1247 s |
| 5 | [Entering the guest room](http://127.0.0.1:4265/?ep=5&at=661) | 21 | 977 | 练功记, scene 12, 1231.7–1258 s |
| 6 | [Gallery and luggage](http://127.0.0.1:4265/?ep=6&at=733) · [Climb with the trunk](http://127.0.0.1:4265/?ep=6&at=769) | 24 | 1,055 | 画画记, scene 17, 1211.5–1236.5 s |

The 82 chapters use the supplied matched scripts and broadcast captions. The four sketches have no dialogue cards. Their boundaries are estimates between the surrounding cues, checked against the picture. In Episode 6 the picture cuts from scene 10 at 836.6 s to scene 12 by 837.2 s. The DVD courtyard scene 11 remains available in the screenplay and `readAlignment(6)` with its original number. In Episode 5 a nested repeat of `ep5-s1-l33` occupies the same screen time as its parent. Both rows stay in the alignment. The player and local mix count the continuous caption from 79.44 to 80.44 s once.

Episodes 1 and 2 use the earlier staging and their existing mixes. The newer Episode 2 alignment folds a repeated card and shifts subsequent cue IDs relative to its saved voice takes. The preview keeps the matching earlier snapshot, including [the count and entrance at 97 s](http://127.0.0.1:4265/?ep=2&at=97).

## Picture evidence

These observations use the supplied `video/episode-N.webm` files. [Direction data](direction.js) records checkpoints across all scenes. A timestamp locates an observation in the recording. It does not specify the exact start or end of every gesture.

| Episode | Recording seconds | Detail used for staging |
| --- | --- | --- |
| 3 | 170.7, 197, 365 | Position in the courtyard, doorway and reverse view into the sleeping quarters |
| 3 | 765.9, 1223, 1666, 2317.38 | Activity on the stairs, the reading sketch, the well and 秀才 on the table |
| 4 | 631.1, 643, 652, 800 | 大嘴娘 on the bed, rising to answer and receiving help |
| 4 | 923, 1030.6, 1221, 1235, 2250.2 | Tea, the bowl, the vat and tumble in the sketch, and the cup reveal |
| 5 | 381.26, 404, 490 | Screen and porcelain shelves, standing struggle and handcuffs at the tea table |
| 5 | 651.6, 665, 683, 690, 934 | Seat against the lattice window, 佟湘玉 entering, between two people, leaving, and a crowded reverse view |
| 5 | 516.62, 1229.92, 1233, 1245, 1595.78 | Rooftop, lane, exercise sketch and return to the roof |
| 6 | 139.4, 146, 153.06, 156, 240 | Approach, looking back on the flight, entrance beside the shelves and hinge, then the sickbed |
| 6 | 374, 378, 383, 422, 460 | Trunk behind the rail, passing it at the turn, weight against the chest, attempted lift and descent |
| 6 | 734.9, 740, 770, 785, 792 | 蕙兰 leading, 白展堂 approaching, rope handles in two hands, undoing the load behind the rail and the next entrance |
| 6 | 1213, 1223, 1997.7, 1999, 2371.3 | Drawing sketch, 邢育森 coming down and turning, and 李大嘴 calling over the rail |

## What connects upstairs

The [layout study by JOYFULV, hand drawing credited to 天使小麻油](https://www.bilibili.com/opus/646022266046382117) suggests an L-shaped stair and a cross-gallery. The proposed plan puts 佟湘玉's bed beside her door, a cabinet on the short wall and a table across the room. The side passage continues to the guest room, with a lattice window seat opposite the bed. The filming layout separates several interiors. The passage, exact dimensions and connecting walks across edits are staging decisions. The recordings above guide the furniture, flowers, door swings, rail and camera positions.

[The shared inn model](inn.js) uses 16 treads, each 0.21 scene units high. The turn is at 1.68 and the gallery at 3.36. Follow `foot → turn → landing → corner → passage → threshold → inside`. The room beside the landing has its own entrance. The [set](set.js) and walking tracks use the same measurements. The guest leaves pivot independently of the downstairs room. Use the upstairs plan in the player to inspect the layout.

## Verification and limits

```sh
cd theatre
npm test
node audit.js
for n in 3 4 5 6; do node workflow.js "$n" verify; done
# With the local preview running in another terminal
node smoke.js http://127.0.0.1:4265/
PORT=4265 npm run highlights
```

The tests check seeking, cast and cue coverage, two quiz modes, support feet on both flights, the knock and door order, and grip changes. The audit samples camera subjects and positions at 25 Hz in landscape and portrait. It tests geometric proxies. Clothing, individual fingers, railings and some furniture can still clip. Camera cuts between observed moments, ambient reactions and the unseen parts of walks are interpreted. This is a stylized reconstruction with shared dialogue coverage between directed beats.

The reel in `.cache/tongfu-3-6.mp4` uses the player's portrait canvas, overlaid captions and the local dialogue mixes. The local mixes include original excerpts for some turns. Timing flags identify takes for listening review. The model, recordings, local mixes and review captures remain local.

The [public theatre](https://wlwz.yufeng.place/) includes Episodes 1–6 with a separate synthesized soundtrack. For Episodes 3–6 the public mix adds 126 synthesized group turns. One 客人 turn in Episode 3 and five 怪声 turns in Episode 6 have captions and silent audio. The existing caption-only 王公子 turn in Episode 1 remains unchanged.

| Local listening page | Synthetic turns | Source turns | Flagged for timing |
| --- | ---: | ---: | ---: |
| [Episode 3](../voices/data/episode-3.html) | 862 | 64 | 16 |
| [Episode 4](../voices/data/episode-4.html) | 885 | 24 | 11 |
| [Episode 5](../voices/data/episode-5.html) | 847 | 15 | 23 |
| [Episode 6](../voices/data/episode-6.html) | 890 | 29 | 5 |

The browser run checked both soundtracks, late seeking, saved positions, quiz playback and replay for all six episodes. The geometry audit sampled 251,176 frames across Episodes 3–6. The 126 recorded checkpoints were captured separately in Chrome for visual review. The 55 flagged takes still need listening review.

`voices/verify.py --dub` checks the selected episode against its current cues, the audio, the generated takes and the source prompt IDs. Running `voices/verify.py` without flags checks the entire extraction archive. The earlier archive's timing data for Episode 6 predates the current cue numbering, so this broader comparison reports a stale snapshot. The per-episode listening pages associate clips by speaker and recording time. Re-extracting the whole archive would change the prompt library used by the retained performances.