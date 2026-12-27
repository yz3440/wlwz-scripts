import test from 'node:test'
import assert from 'node:assert/strict'
import { actor, arc, carry, channel, close, knock, open, path, turn, walk } from './animation.js'
import { cut, dolly, frame, sequence } from './blocking.js'
import { audit } from './audit.js'
import { threshold } from './bedroom.js'
import { loadEpisode } from './episode.js'
import { block } from './stage.js'

const episode = loadEpisode(2)
const at = (t) =>
  block(
    episode.scenes.findLast((sc) => sc.start <= t),
    t,
  )

test('tracks hold, turn by the shortest arc, and reconstruct after a seek', () => {
  const route = path([0, 1, 3.1], turn(0, 1, -3.1), walk(2, 4, 2, 1))
  assert.ok(Math.abs(route(0.5).face - Math.PI) < 0.001)
  assert.equal(route(1.5).x, 0)
  const middle = route(3)
  assert.equal(middle.x, 1)
  assert.equal(route(4).x, 2)
  assert.deepEqual(route(3), middle)
  const door = channel(0, open(4, 5), close(8, 9))
  assert.deepEqual([5, 6, 4.5, 9, 4].map(door), [1, 1, 0.5, 0, 0])
  assert.deepEqual(arc(1, 0, 2, [0, 0, 0], [2, 0, 0], 1).position, [1, 1, 0])
  assert.deepEqual(carry(route(4), [0, 1, 1], [0, 0, 0]), [3, 1, 1])
  const gesture = actor(route, {}, knock(11, 11.4), knock(20))
  assert.equal(gesture(11).strike, 1)
  assert.equal(gesture(11.2).strike, 0)
  assert.equal(gesture(12).knock, undefined)
})

test('the director rejects ambiguous clips, cameras and references', () => {
  const scene = {
    start: 1,
    end: 10,
    cast: { A: path([0, 0, 0]) },
    cameras: {
      wide: frame([0, 1, 4], [0, 1, 0], 54, 'A'),
      single: frame([0, 1, 2], [0, 1, 0], 36, 'A'),
    },
    cuts: [cut(1, 'wide', dolly(2, 4, 'single')), cut(5, 'wide')],
  }
  assert.equal(sequence(scene).sample(3).eye[2], 3)
  assert.throws(() => path([0, 0, 0], walk(1, 3, 0, 1), turn(2, 4, 0)))
  assert.throws(() => channel(0, open(1, 1)))
  assert.throws(() => sequence({ ...scene, cuts: [cut(1, 'absent')] }))
  assert.throws(() => sequence({ ...scene, cuts: [cut(1, 'wide', dolly(2, 11, 'single'))] }))
  assert.throws(() => sequence({ ...scene, cameras: { wide: frame([0, 1, 2], [0, 0, 0], 44, 'B') } }))
})

test('Bai knocks outside, Bei clears the entrance, Bai crosses before Tong', () => {
  for (const t of [51.12, 51.48, 88.28, 97.52, 97.89, 466.51, 1831.7]) {
    const shot = at(t)
    const person = shot.cast[t < 200 ? '白展堂' : t < 500 ? '吕秀才' : '莫小贝']
    assert.equal(shot.props.door, 0)
    assert.equal(person.strike, 1)
    assert.ok(person.x < threshold.x)
  }
  for (let i = 0; i <= 55 * 25; i++) {
    const shot = at(51 + i / 25)
    assert.ok(shot.cast.白展堂.x < threshold.x && shot.cast.佟湘玉.x < threshold.x)
    assert.ok(shot.cast.莫小贝.x > threshold.x && shot.cast.郭芙蓉.x > threshold.x)
    assert.equal(shot.props.door, 0)
  }
  assert.equal(at(104.41).cast.郭芙蓉.recline, 1)
  assert.ok(at(106.55).props.door > 0 && at(106.55).props.door < 1)
  assert.ok(at(106.96).cast.莫小贝.z > threshold.z + 1)
  assert.ok(at(107.8).cast.白展堂.x > threshold.x && at(107.8).cast.佟湘玉.x < threshold.x)
  assert.ok(at(109.45).cast.佟湘玉.x > threshold.x)
  assert.ok(at(505.9).cast.吕秀才.x < threshold.x)
})

test('the audit catches a dropped actor, jump, closed crossing, bad framing and undeclared cut', () => {
  const { errors } = audit(episode, {
    from: 107,
    to: 108.1,
    sample(sc, t) {
      const shot = block(sc, t)
      if (t < 107.2) delete shot.cast.佟湘玉
      if (t > 107.87) shot.cast.莫小贝.z += 2
      shot.props.door = 0
      shot.camera = 'unknown'
      shot.aim = [20, 4, 0]
      return shot
    },
  })
  for (const prefix of ['missing track', 'jump', 'blocked crossing', 'outside', 'undeclared camera'])
    assert.ok(
      errors.some((e) => e.reason.startsWith(prefix)),
      prefix,
    )
})

test('episode 1 preserves the cast across reverse angles and freezes', () => {
  const first = loadEpisode(1)
  const { errors, review } = audit(first)
  assert.deepEqual(errors, [])
  assert.deepEqual(review, [])
  const guo = (t) => block(first.scenes[28], t).cast.郭芙蓉
  assert.deepEqual(guo(1496.6), guo(1503.6))
  assert.equal(guo(1503.8).freeze, false)
})

test('episode 2 passes continuous blocking at 25 Hz including silent beats and camera cuts', () => {
  const { errors, review, directed, frames } = audit(episode)
  assert.deepEqual(errors, [])
  assert.deepEqual(review, [])
  assert.ok(directed > 19000 && frames > 62000)
})
