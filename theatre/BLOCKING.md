# Directing a scene

The scene language is a set of JavaScript functions. The player and verifier import the same modules. Each shot samples the absolute recording clock in seconds, including silences. A cut changes the camera while the actor and prop tracks keep running.

Episodes 3–6 share the [scene compiler](company.js). Add observations and choices in [direction.js](direction.js). The [reconstruction notes](RECONSTRUCTION.md) explain which movements follow the recording and how to inspect them.

* `cast` includes quiet listeners. A room supplies the default marks. `paths` overrides them with a starting mark and timed destinations. `['foot', [772, 780, 'landing']]` climbs both flights. Use the same waypoints in reverse for a descent. `inn.js` provides steps per flight and `stairPose()` solves the knees against the support tread for each actor's scale.
* `actions` are `[role, channel, start, end, amount, fade]`. The knock channel takes two contact times. `guestDoor` gives initial openness followed by `[start, end, openness]` changes. Author hinge motion separately from the call, reaching hand and threshold crossing.
* `items` hold prop type, optional visibility window, world marks and carrier. A `heavy` prop uses both wrist transforms during a lift. Give it `pick`, `drop`, `at` and `rest`. Match the next carrier's `at` to the prior `rest` when passing a load.
* `views` are `[start, end, subject, framing, yaw]`. The lens tracks a sampled head position. It tries reverse angles and shorter distances if a wall or foreground actor obstructs a shot. Explicit windows take priority over dialogue coverage. The `evidence` rows use source seconds and a short observation. The compiler associates the nearby cue if there is one.

## Start with evidence

1. Run `npm run episode -- 2 plan`. Read the script actions, speaker directions, reactions, and timed cards around each entrance. List the people on both sides of the doorway, including silent witnesses. Keep offscreen speakers in the world.
2. Review the recording before and after each cut. Mark the approaching hand, first contact, latch release, first crossing and last crossing separately. A line ID associates a direction with its dialogue. A line start can differ from the action by several seconds.
3. Choose a continuous time range. The script can change scene numbers during one movement. Episode 2 scenes 2–4 share [one continuous plan](bedroom.js). In scene 4 the screenplay groups the entrance into a single action. The stage holds 白展堂 outside through his count, animates the two door leaves, gives 莫小贝 a sidestep, then brings 白展堂 and 佟湘玉 through in order.
4. Author routes and cameras. Record evidence as `[seconds, lineId, observation]`. Run the tests, review the actual render next to the source and correct both missed actions and poor sightlines.

Open [the count and entrance](https://wlwz.yufeng.place/?ep=2&at=97) and press play. The optional `at` parameter uses recording seconds. Opening a link leaves the saved position alone until playback starts.

## Write the tracks

Actor marks use `[x, z, facing, y = 0]`. The floor is XZ. Facing is in radians from +Z toward +X. Camera, set and prop vectors are [X, Y, Z]. Lens values are vertical degrees. This example uses an invented rehearsal clock.

```js
import { actor, channel, knock, open, path, walk } from './animation.js'
import { cut, dolly, frame, sequence } from './blocking.js'

const rehearsal = sequence({
  start: 0, end: 8,
  cast: {
    visitor: actor(
      path([11.23, -10.39, Math.PI / 2], walk(4, 7, 14.5, -10.39)),
      {}, knock(1, 1.4, 1.8),
    ),
  },
  marks: { latch: [12, 1.2, -10.39] },
  props: { door: channel(0, open(3, 3.8)) },
  cameras: {
    porch: frame([11.16, 1.67, -8.24], [11.59, 1.34, -10.37], 40, 'visitor'),
    entrance: frame([15.44, 1.73, -8.87], [12.21, 1.23, -10.4], 53, 'latch'),
    follow: frame([15.73, 1.9, -7.24], [14.34, 1.26, -10.52], 54, 'visitor'),
  },
  cuts: [cut(0, 'porch'), cut(3, 'entrance', dolly(4, 7, 'follow'))],
})
const shot = rehearsal.sample(5.5)
```

| Motion | Authoring rule |
| --- | --- |
| Walk, run, climb | `path(initial, walk(start, end, x, z, facing?, y?), …)` holds between moves. Distance controls stride. Add waypoints around obstacles. |
| Turn | `turn(start, end, facing)` rotates in place along the shorter arc. |
| Pose | `actor(path, channels, ...gestures)` accepts constants and time functions for the rig. Use `channel(initial, to(start, end, value), …)` for a persistent change such as reclining. |
| Gesture | Layer `point`, `reach`, `crouch`, or `gesture(rigKey, start, end, amount, fade)`. Use `knock(...contactTimes)` for a raised arm and separate strikes. Keys must be supported by the rig. |
| Prop | `open` and `close` move scalar channels to 1 and 0. `carry` follows a local offset and blends to a world position. `arc` returns a ballistic position and normalized time. See [props.js](props.js). |
| Camera | `frame(eye, aim, fov, ...subjects)` names required faces or set marks. `cut` switches views. `dolly` interpolates position, target and lens within a shot and switches required subjects at the midpoint. |

Register the sequence under the matching scene numbers in [routes.js](routes.js) for Episode 2. [stage2.js](stage2.js) joins the shot to the actual playing cue. [hall.js](hall.js) shows how to use motion tracks alongside an existing camera director. Add browser modules to the asset list in [production.js](production.js). For a new episode, register its plans in the episode dispatcher and the audit and review commands. Use one plan across boundaries that should stay continuous.

## Verify and inspect

Run from `theatre/` with dependencies installed.

```sh
npm run audit
npm test
npm start
# In a second terminal with the local preview running
npm run review -- 2
npm run review -- 1 814 815.03 818 820.61
```

The audit checks each scene at 25 Hz. It reports roster changes, speeds over five units per second, marks less than 0.95 units apart at similar heights, hall table clearance, missing speakers, invalid camera geometry, and unexpected fast camera moves. Episode 2 also checks bedroom table and doorway clearance. Scene changes reset continuity unless both scenes share one plan.

Named camera plans in Episode 2 scenes 2–4, 7 and 15 add checks for shot identity, evidence timing, cast coverage, head and set targets at aspect ratios 1.6 and 0.56, other heads in the sightline and the bedroom wall. Other scenes check the base camera and whether each actor comes into view. Automatic portraits, player orbit and quiz framing can change the final image.

The review command needs FFmpeg, local recordings and Chrome. Set `CHROME` for a specific executable and `PORT` for a nondefault local server. Open `.cache/review-2.html` to compare source and render with the camera, cast coordinates, door state, cue, and script actions. Each run replaces the local sheet for that episode. It stays out of the public build.

Review contact poses, silhouettes, screen direction, hands passing through objects, and identity against the actual frames. The geometry checks use approximate heads and root positions. They cannot certify every limb, prop, costume, or script interpretation.
