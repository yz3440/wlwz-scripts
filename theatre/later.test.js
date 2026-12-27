import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadEpisode } from './episode.js'
import { turns } from './turns.js'
import { block } from './stage.js'
import { planFor } from './company.js'
import { perform } from './motion.js'
import { audit } from './audit.js'

const cases = [
  [7, 23, 1001, 825, [13], 1],
  [8, 22, 1083, 899, [11, 14], 1],
  [9, 23, 951, 845, [11], 0],
  [10, 20, 940, 832, [11], 19],
]
const episodes = new Map(cases.map(([ep]) => [ep, loadEpisode(ep)]))
const sample = (ep, t) =>
  block(
    episodes.get(ep).scenes.find((s) => s.start <= t && t < s.end),
    t,
  )
for (const [ep, count, cards, lines, silent, extra] of cases) {
  const data = episodes.get(ep)
  test(`Episode ${ep} keeps all caption windows, silent chapters and voice turns`, () => {
    const cues = data.scenes.flatMap((s) => s.cues)
    assert.equal(data.scenes.length, count)
    assert.equal(cues.length, cards)
    assert.equal(cues.filter((c) => c.id.includes('-u')).length, extra)
    assert.deepEqual(
      data.scenes.filter((s) => !s.cues.length).map((s) => s.n),
      silent,
    )
    const inventory = turns(ep)
    assert.equal(inventory.length, lines)
    assert.equal(new Set(inventory.map((r) => r.id)).size, lines)
    let clock = data.start
    for (const scene of data.scenes) {
      assert.equal(scene.start, clock)
      const plan = planFor(scene)
      assert.ok(plan.evidence.length)
      for (const [t, id, note] of plan.evidence) {
        assert.ok(t >= scene.start && t < scene.end && note, scene.n)
        assert.ok(!scene.cues.length || scene.cues.some((c) => c.id === id))
        const shot = block(scene, t)
        for (const name of Object.keys(shot.cast))
          assert.ok(Object.values(perform(scene, shot, t, name)).every(Number.isFinite))
        block(scene, scene.end - 0.01)
        assert.deepEqual(block(scene, t), shot)
      }
      for (const [n] of plan.score.actions ?? []) assert.ok(plan.cast[n], `${ep}.${scene.n} action ${n}`)
      for (const item of plan.items) {
        const t =
          (Math.max(item.start ?? scene.start, scene.start) + Math.min(item.end ?? scene.end, scene.end)) / 2
        assert.ok(t >= scene.start && t <= scene.end)
        if (item.carrier) assert.ok(plan.cast[item.carrier])
        const { position, yaw, tilt } = block(scene, t).props.items.find((x) => x.kind === item.kind)
        assert.ok([...position, yaw, tilt].every(Number.isFinite))
      }
      for (const c of scene.cues) {
        assert.ok(c.start >= clock && c.end <= scene.end && c.end > c.start)
        for (const t of [c.start, c.end - 0.001]) {
          const shot = block(scene, t)
          assert.equal(shot.cue, c)
          assert.ok(shot.talking)
          assert.deepEqual(shot.speakers, c.cast ?? c.speaker.split('、'))
          assert.ok(shot.speakers.every((n) => shot.cast[n]))
        }
        clock = c.end
      }
      clock = scene.end
    }
    assert.equal(clock, data.end)
  })
  test(`Episode ${ep} has continuous collision-free routes and covered shots in both crops`, () => {
    const report = audit(data)
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.review, [])
    assert.equal(report.directed, report.frames)
    assert.ok(report.frames > 61000)
  })
}

test('hand attachments, entrances, reverse seeks and group dialogue', () => {
  const mirror = sample(7, 9.75)
  assert.deepEqual(mirror.props.items[0].socket, ['佟湘玉', 0])
  assert.ok(sample(7, 198).cast.佟湘玉.flight)
  assert.equal(sample(7, 658.4).cast.吕秀才.strike, 1)
  assert.equal(sample(7, 982.63).cast.郭芙蓉.sweep, 1)
  assert.deepEqual(sample(7, 2413.68).props.items[0].socket, ['郭芙蓉', 'both'])
  assert.deepEqual(sample(7, 9.75), mirror)
  assert.equal(sample(8, 74).cast.佟湘玉.veil, 1)
  assert.equal(sample(8, 932.87).cast.白展堂.embrace, 1)
  assert.equal(sample(8, 932.87).cast.佟湘玉.embrace, 1)
  assert.ok(sample(8, 1167).cast.吕秀才.y > 0.6)
  assert.ok(sample(8, 1796.55).cast.邢育森.x < sample(8, 1794.98).cast.邢育森.x)
  assert.ok(sample(9, 1673.14).props.items.some((i) => i.kind === 'studio'))
  assert.ok(sample(9, 2522.39).props.items[0].position[1] > 0)
  assert.ok(sample(10, 677).props.items[0].position[1] > 2)
  assert.equal(sample(10, 1390.22).props.items[0].kind, 'buns')
  assert.deepEqual(sample(10, 1985.82).speakers, ['李大嘴', '白展堂'])
})
