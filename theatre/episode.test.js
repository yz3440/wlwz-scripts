import { perform, eyeBeat } from './motion.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { loadEpisode } from './episode.js'
import { block } from './stage.js'

const { scenes, start, end } = loadEpisode()
test('chapter boundaries preserve all timed dialogue', () => {
  assert.equal(scenes.length, 37)
  assert.deepEqual(
    scenes.filter((s) => !s.cues.length).map((s) => s.n),
    [2, 28],
  )
  const cues = scenes.flatMap((s) => s.cues)
  assert.equal(cues.length, 978)
  let last = start
  for (const [i, s] of scenes.entries()) {
    assert.equal(s.n, i + 1)
    assert.equal(s.start, i ? scenes[i - 1].end : start)
    assert.ok(s.start < s.end)
    for (const c of s.cues) {
      assert.equal(c.id, 'ep1-s' + s.n + '-l' + c.l)
      assert.ok(c.start >= s.start && c.end <= s.end && c.start < c.end)
      assert.ok(c.start >= last)
      assert.ok(c.text && c.script && c.speaker)
      last = c.start
    }
  }
  assert.ok(last < end)
})
test('each speaker has a mark inside the base camera at their cue', () => {
  const problems = []
  for (const sc of scenes)
    for (const c of sc.cues) {
      const b = block(sc, (c.start + c.end) / 2)
      const camera = new PerspectiveCamera(b.fov, 1.6, 0.04, 100)
      camera.position.set(...b.eye)
      camera.lookAt(...b.aim)
      camera.updateMatrixWorld()
      const present = b.speakers.filter((name) => b.cast[name])
      if (c.speaker === '众人') {
        assert.ok(present.length >= 2, c.id)
        continue
      }
      assert.deepEqual(present, b.speakers, c.id)
      for (const name of present) {
        const p = b.cast[name]
        const v = new Vector3(
          p.x,
          p.y + (name === '莫小贝' ? 1.14 : 1.46) - (p.crouch ? 0.35 : 0),
          p.z,
        ).project(camera)
        if (!(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1))
          problems.push([c.id, name, v.x.toFixed(1), v.y.toFixed(1)])
      }
    }
  assert.deepEqual(problems, [])
})
test('seeking is deterministic, including silent action and freeze beats', () => {
  for (const s of scenes)
    for (let t = s.start; t < s.end; t += 0.73) {
      const shot = block(s, t)
      assert.ok(Object.keys(shot.cast).length)
      assert.ok(
        [...shot.eye, ...shot.aim, ...Object.values(shot.cast).flatMap((p) => [p.x, p.y, p.z])].every(
          Number.isFinite,
        ),
      )
      assert.deepEqual(shot, block(s, t))
    }
  assert.ok(block(scenes[1], 118).abacus)
  assert.equal(block(scenes[23], 900).cast.郭芙蓉.freeze, true)
  assert.equal(block(scenes[28], 1498).cast.郭芙蓉.freeze, true)
  assert.equal(block(scenes[28], 1504).cast.郭芙蓉.freeze, false)
})

// Body clearance guard. Always scan between cues as well, including the chase
// and silent transitions. A scene cut is not a continuous navigation path.
test('separate actor marks at 25 Hz across both episodes', () => {
  let nearest = Infinity
  for (const sc of [...scenes, ...loadEpisode(2).scenes]) {
    for (let i = 0; i < (sc.end - sc.start) * 25; i++) {
      const t = sc.start + i / 25,
        { cast } = block(sc, t)
      const people = Object.entries(cast)
      for (let a = 0; a < people.length; a++) {
        const [first, p] = people[a]
        for (const [second, q] of people.slice(a + 1)) {
          if (Math.abs(p.y - q.y) > 1.35) continue
          const d = Math.hypot(p.x - q.x, p.z - q.z)
          nearest = Math.min(nearest, d)
          if (d < 0.95)
            assert.fail('scene ' + sc.n + ' @ ' + t + ' ' + first + ' / ' + second + ' distance ' + d)
        }
      }
    }
  }
  assert.ok(Number.isFinite(nearest))
})

test('stairs and counterattack have continuous routes and a landing', () => {
  for (const [n, name, a, b] of [
    [24, '白展堂', 813.61, 820.5],
    [24, '郭芙蓉', 815.06, 820.5],
    [25, '李大嘴', 1042.8, 1052],
  ]) {
    let prev
    for (let t = a; t < b; t += 0.04) {
      const p = block(scenes[n - 1], t).cast[name]
      if (prev)
        assert.ok(Math.hypot(prev.x - p.x, prev.y - p.y, prev.z - p.z) < 0.16, name + ' jumped at ' + t)
      prev = p
    }
  }
  // Before the descent she is still crossing the gallery, above the lower landing.
  const waiting = block(scenes[23], 814).cast.郭芙蓉
  assert.ok(waiting.walk && waiting.y > 3.3 && waiting.z < -4.9)
  assert.ok(block(scenes[24], 1047).cast.李大嘴.y > 0.8)
  assert.equal(block(scenes[24], 1049).cast.李大嘴.y, 0)
})
test('the two blink answers work during the pressure-point hold', () => {
  for (const t of [1490.06, 1490.26, 1490.56, 1496.1, 1496.3, 1496.6]) {
    const sc = scenes[28],
      shot = block(sc, t)
    assert.equal(shot.cast.郭芙蓉.freeze, true)
    assert.equal(perform(sc, shot, t, '郭芙蓉').blink, 1)
    assert.ok(eyeBeat(t - 0.105, '郭芙蓉', true) < 0.08)
    assert.equal(eyeBeat(t, '白展堂', true), 0)
  }
  assert.equal(eyeBeat(1495.2, '郭芙蓉', true), 0)
})
test('gesture and gaze channels are deterministic and finite at every turn', () => {
  for (const sc of scenes) {
    for (const cue of sc.cues) {
      const t = cue.start + 0.02,
        shot = block(sc, t)
      for (const name in shot.cast) {
        const frame = perform(sc, shot, t, name)
        assert.ok(Object.values(frame).every(Number.isFinite), cue.id + ' ' + name)
        assert.deepEqual(frame, perform(sc, shot, t, name))
      }
    }
  }
  const sc = scenes[0],
    t = 111.3
  assert.ok(perform(sc, block(sc, t), t, '佟湘玉').smile > 0.9)
})

test('Episode 2 uses the CCTV cut and preserves script numbering', () => {
  const e = loadEpisode(2)
  assert.equal(e.title, '第二回 掌柜的慰问装病者 跑堂人收拾寻衅女')
  assert.deepEqual(
    e.scenes.map((s) => s.n),
    Array.from({ length: 18 }, (_, i) => i + 2),
  )
  assert.equal(e.start, 9)
  assert.equal(e.end, 2509.94)
  assert.deepEqual(
    e.scenes.filter((s) => !s.cues.length).map((s) => s.n),
    [10],
  )
  assert.equal(e.scenes.flatMap((s) => s.cues).length, 921)
  let last = e.start
  for (const sc of e.scenes) {
    assert.equal(sc.start, last)
    assert.ok(sc.start < sc.end)
    for (const c of sc.cues) {
      assert.ok(last <= c.start && c.start < c.end && c.end <= sc.end, c.id)
      assert.equal(c.id, 'ep2-s' + sc.n + '-l' + c.l)
      for (const t of [c.start, (c.start + c.end) / 2, c.end - 0.001]) {
        const shot = block(sc, t)
        assert.equal(shot.talking, true)
        assert.equal(shot.cue, c)
        for (const name of shot.speakers) {
          assert.ok(shot.cast[name], c.id + ' ' + name)
          assert.ok(Object.values(perform(sc, shot, t, name)).every(Number.isFinite))
        }
      }
      last = c.end
    }
    last = sc.end
  }
  assert.throws(() => loadEpisode(11))
})
test('episode-specific blocking, props and wardrobe survive a seek', () => {
  const e = loadEpisode(2)
  const at = (t) =>
    block(
      e.scenes.findLast((s) => s.start <= t),
      t,
    )
  assert.equal(at(28).cast.郭芙蓉.recline, 1)
  assert.ok(at(640).cast.白展堂.mask)
  assert.ok(at(810).props.basin)
  assert.ok(at(949.6).cast.白展堂.press > 0.9)
  assert.ok(at(1225).props.sacks)
  assert.ok(at(1593).props.lantern)
  assert.ok(at(1748.4).props.blade)
  assert.ok(at(1876).props.letter)
  assert.ok(at(2273).props.stool)
  assert.equal(at(2459).cast.燕小六.outfit, 'blue')
  for (let t = e.start; t < e.end; t += 0.73) {
    const shot = at(t)
    assert.ok(Object.keys(shot.cast).length)
    if (shot.focus) assert.ok(shot.cast[shot.focus])
    assert.deepEqual(shot, at(t))
  }
})
