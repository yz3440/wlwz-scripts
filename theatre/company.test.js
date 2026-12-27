import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audit, project } from './audit.js'
import { stairPose } from './animation.js'
import { planFor } from './company.js'
import { loadEpisode, readAlignment, released, staged } from './episode.js'
import { stairs, treads, travel, upperY, wallBetween } from './inn.js'
import { perform, reaction } from './motion.js'
import { block } from './stage.js'

const expected = [
  [3, 19, 1048, 10, '读书记'],
  [4, 18, 1063, 11, '寻人记'],
  [5, 21, 977, 12, '练功记'],
  [6, 24, 1055, 17, '画画记'],
]
const performances = new Map(expected.map(([ep]) => [ep, loadEpisode(ep)]))
const sceneAt = (ep, t) => performances.get(ep).scenes.find((s) => s.start <= t && t < s.end)
const at = (ep, t) => block(sceneAt(ep, t), t)

test('the public and local rosters include ten productions with the original script numbers', () => {
  assert.deepEqual(released, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.deepEqual(staged, released)
  assert.equal(readAlignment(6).scenes[10].place, '后院')
  assert.equal(sceneAt(6, 836.6).n, 10)
  assert.equal(sceneAt(6, 837.2).n, 12)
  const nested = readAlignment(5).scenes[0].cues.filter(
    (c) => c.id === 'ep5-s1-l33' && c.text === '吓了我一身汗',
  )
  assert.equal(nested.length, 2)
  assert.equal(at(5, 79.5).cue.start, 79.44)
  assert.equal(at(5, 80.439).cue.start, 79.44)
})

for (const [ep, scenes, cues, silent, title] of expected) {
  const data = performances.get(ep)
  test(`Episode ${ep} retains every dialogue exposure, silent action and recorded checkpoint`, () => {
    assert.equal(data.scenes.length, scenes)
    assert.equal(data.scenes.flatMap((s) => s.cues).length, cues)
    assert.deepEqual(
      data.scenes.filter((s) => !s.cues.length).map((s) => [s.n, s.time]),
      [[silent, title]],
    )
    let clock = data.start
    for (const sc of data.scenes) {
      assert.equal(sc.start, clock)
      const plan = planFor(sc)
      assert.ok(plan.evidence.length, sc.n)
      for (const [t, id, description] of plan.evidence) {
        assert.equal(sceneAt(ep, t), sc, `stale checkpoint ${ep}.${sc.n} at ${t}`)
        assert.ok(description && (sc.n === silent || sc.cues.some((c) => c.id === id)))
        const shot = block(sc, t)
        for (const { position, yaw, tilt } of shot.props.items)
          assert.ok([...position, yaw, tilt].every(Number.isFinite))
        assert.deepEqual(shot, block(sc, t))
      }
      for (const cue of sc.cues) {
        assert.ok(cue.start >= clock && cue.end <= sc.end && cue.start < cue.end, cue.id)
        for (const t of [cue.start, cue.end - 0.001]) {
          const shot = block(sc, t)
          assert.ok(shot.talking && shot.cue === cue, cue.id)
          assert.ok(shot.speakers.length && shot.speakers.every((s) => shot.cast[s]), cue.id)
          for (const name of Object.keys(shot.cast))
            assert.ok(Object.values(perform(sc, shot, t, name)).every(Number.isFinite), cue.id + ' ' + name)
        }
        clock = cue.end
      }
      clock = sc.end
    }
    assert.equal(clock, data.end)
  })
  test(`Episode ${ep} passes 25 Hz blocking and named shots in both framings`, () => {
    const report = audit(data)
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.review, [])
    assert.equal(report.frames, report.directed)
    assert.ok(report.directed > 62000)
  })
}

test('the two flights meet the cross-gallery and the guest approach clears both doorways', () => {
  assert.equal(treads.length, 16)
  assert.equal(treads[7].y, stairs.turn[3])
  assert.equal(treads.at(-1).y, upperY)
  const up = travel('foot', [
    [0, 8, 'landing'],
    [8, 16, 'inside'],
  ])
  const down = travel('inside', [
    [0, 8, 'landing'],
    [8, 16, 'foot'],
  ])
  for (let i = 0; i < 400; i++) {
    const a = up(i / 25),
      b = down(16 - i / 25)
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y) < 0.001)
    assert.ok(a.y <= upperY && a.y >= 0)
    if (i >= 200) {
      assert.equal(a.y, upperY)
      const next = up((i + 1) / 25)
      assert.equal(wallBetween([a.x, 5, a.z], [next.x, 5, next.z]), false)
    }
  }
  assert.equal(wallBetween([-3.31, 4.9, -9.3], [-3.31, 4.9, -11.3]), false)
  assert.equal(wallBetween([-5, 4.9, -9.3], [-5, 4.9, -11.3]), true)
  assert.equal(wallBetween([1, 5.16, -4.1], [-1.58, 4.94, -5.49]), true)
})

test('a knock precedes the crossing, the actor holds the trunk through the turn, and seeks restore the grip', () => {
  assert.equal(at(3, 193.2).cast.佟湘玉.strike, 1)
  assert.equal(at(3, 193.2).props.door, 0)
  assert.equal(at(3, 198.8).props.door, 1)
  assert.ok(at(3, 198.8).cast.佟湘玉.x > 12)
  assert.equal(at(6, 227.8).cast.李大嘴.strike, 1)
  assert.equal(at(6, 227.8).props.guestDoor, 0)
  assert.equal(at(6, 232).props.guestDoor, 1)
  assert.equal(at(5, 662).props.guestDoor, 0)
  assert.equal(at(5, 665).props.guestDoor, 1)
  assert.ok(at(6, 240).cast.蕙兰父.recline > 0.95)
  for (const t of [734.8, 737, 740, 746.5, 748.5, 770, 775.5, 778, 780.5, 781.75, 782.7]) {
    const before = at(6, t)
    const [load] = before.props.items
    assert.equal(load.kind, 'trunk')
    const name = t < 745 ? '蕙兰父' : '白展堂'
    assert.equal(load.grip, name)
    assert.equal(before.cast[name].holdLoad, 1)
    for (const aspect of [1.6, 0.56]) assert.ok(project(before, aspect)[before.subjects[0]].visible)
    at(6, 785)
    assert.deepEqual(before, at(6, t))
  }
  assert.equal(at(6, 785).cast.白展堂.holdLoad, 0)
  assert.equal(at(6, 785).cast.白展堂.y, upperY)
  assert.ok(Math.abs(at(6, 785).props.items[0].position[1] - upperY - 0.28) < 1e-8)
})

test('stair knees keep the supporting ankle centred on its tread in both directions', () => {
  for (const [from, to] of [
    ['foot', 'landing'],
    ['landing', 'foot'],
  ]) {
    const sample = travel(from, [[0, 8, to]])
    for (let i = 0; i < 200; i++) {
      const { flight } = sample(i / 25)
      const support = Math.round(flight.step)
      for (const size of [0.86, 1, 1.06]) {
        const { legs, pelvis } = stairPose(flight, size, 0.74)
        const { hip, knee } = legs[support % 2]
        const forward = -0.37 * (Math.sin(hip) + Math.sin(hip + knee))
        const up = pelvis + 0.74 - 0.37 * (Math.cos(hip) + Math.cos(hip + knee))
        assert.ok(Math.abs(size * forward - (support - flight.step) * flight.run) < 1e-7)
        assert.ok(Math.abs(size * up - (support - flight.step) * flight.rise) < 1e-7)
      }
    }
  }
})

test('script aliases and ensemble directions activate listener channels', () => {
  const reactions = [
    { reactor: '老白', description: '老白笑' },
    { reactor: '众人', description: '发抖' },
  ]
  assert.equal(reaction({ reactions }, '白展堂'), '老白笑 发抖')
  assert.equal(reaction({ reactions }, '莫小贝'), '发抖')
  for (const ep of [3, 4, 5, 6]) {
    const cues = performances.get(ep).scenes.flatMap((s) => s.cues)
    assert.ok(cues.some((c) => c.reactions.length))
  }
})
