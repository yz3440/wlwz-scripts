# Episodes 7–10

From `theatre`, run `npm ci` and `npm start`. Open `http://127.0.0.1:4181/?ep=7&cc=bubble&at=9.75` and press play. Change the episode and recording second to visit any checkpoint below. Add `&inspect` on loopback to inspect a frozen frame using `window.reviewBubble(9.75)`. The chapter picker includes scenes with no dialogue. The quiz menu has six reply and six recall rounds for every episode.

## Recording references

|Episode|Chapters|Caption cards|Speech turns|Silent chapters|
|---|---:|---:|---:|---|
|7|23|1,001|825|13|
|8|22|1,083|899|11, 14|
|9|23|951|845|11|
|10|20|940|832|11|

The [score](later.js) records an observation for every chapter, keyed to the recording clock in seconds. Its cast, camera coverage, entrances and prop passes are an interpretation of the footage. Locations use the [inn plan](inn.js), including the two stair flights, upstairs rooms and the narrow women's dormitory entrance.

* **7**. The mirror at 9.75 follows a wrist while the other hand adjusts the hair. Watch the stair descent at 195, the knock and retreat at 658.4, sweeping at 982.63, laundry at 1291.64 and a two-handed pot at 2413.68. The bedroom exchange alternates cameras in place of a split screen.
* **8**. The street scene at 74.07 introduces a red bridal veil. Watch the trunk on the landing, the embrace at 932.87, lifting by the well at 1166.31, the rescue sketch at 1304.4, dragging at 1794.98 and smoke at 1887.72. Chapter 14 retains its guest-room script label and cuts to the hall for the recorded action.
* **9**. The lesson at 1001.92 uses the small dormitory table. The white-stage juggling scene at 1274.86 has individual thrown objects. The dream at 1673.14 dresses the hall with a camera, slate, lights, green background and boom. The note falls from the clothing at 2522.39.
* **10**. Watch the street handout at 18.79, pursuit at 640.71, disarm at 676.6, drunken demonstration at 817.52, fall at 1184.7 and hidden buns at 1390.22. At 1985.82 the two speakers answer together.

`broadcast.js` supplies guarded playback IDs for 21 untagged cards and resolves ensemble memberships. Those assignments are inferences. The supplied matched scripts and captions retain their original tags. Keep the inferred card IDs separate from audited screenplay line numbers. The staging uses selected landmarks, shared joint clips and interpolated paths. The simplified contact poses, background activity, dream costumes and camera coverage can differ from the recording. Some minor characters use a procedural face. The player pairs guest face crops with costume and face textures from the local videos.

## Build the synthesized edition

The source tree excludes recordings, voice data, models, generated masters and the static export. Supply the ten local recordings as `video/episode-N.webm` or `EPN_VIDEO` with the number in place of `N`. Install FFmpeg, Node 22+ and NumPy in the repository's `.venv`. Generate the first six profile masters and the new extension masters with the [voice library](../voice-library/README.md). From `theatre`, generate the extension's `CUES` directory before synthesis.

```sh
node turns.js ../.context/cues
npm test
```

Run the library's synthesis, provenance and verification steps with `CUES` set to the absolute location of that directory. Then set the following two variables to the verified master directories. Each contains `episode-N-public.wav` and `episode-N-public.json` files with the corresponding `verification.json` and `SHA256SUMS`. Run from `theatre`.

```sh
export WLWZ_PROFILE_MASTERS="$PWD/../.context/profile-masters"
export WLWZ_TEN_MASTERS="$PWD/../.context/ten-masters"
(cd "$WLWZ_PROFILE_MASTERS" && shasum -a 256 -c SHA256SUMS)
(cd "$WLWZ_TEN_MASTERS" && shasum -a 256 -c SHA256SUMS)
npm run build
node check.js dist
```

The theatre checks the cue clock and speaker identity, reconstructs the 25 Hz jaw envelope from PCM and verifies silence outside the synthesized intervals. The public build encodes the resulting audio through the PS1-style codec. The local server can also use source audio. Serve `dist` alone for release review. In a second shell, run the following against a loopback static server on port 4181.

```sh
node smoke.js http://127.0.0.1:4181/
PORT=4181 node bubble-audit.js
PORT=4181 node bubble-preview.js --later --movie
```

The browser audit samples the start, middle and end of each caption in three layouts. `later.test.js` checks continuity at 25 Hz, named speakers at both ends of each exposure, complete chapter timing and repeatable seeks. Inspect rendered frames separately for hands, prop visibility and camera composition.