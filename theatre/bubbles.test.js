import assert from 'node:assert/strict'
import test from 'node:test'
import { balloon, captionPreference, captionModes, grid, voicesFor } from './bubbles.js'
import { loadEpisode, staged } from './episode.js'

test('bubble links override stored preferences without changing the default', () => {
  const saved = () => ({ getItem: () => 'cinema' })
  assert.equal(captionModes[captionPreference('', saved)], 'cinema')
  assert.equal(captionModes[captionPreference('?cc=bubble', saved)], 'bubble')
  assert.equal(
    captionPreference('?cc=invalid', () => {
      throw Error('storage disabled')
    }),
    0,
  )
})

test('every card fits the native grid, including the longest line and names', () => {
  for (const ep of staged)
    for (const c of loadEpisode(ep).scenes.flatMap((s) => s.cues)) {
      for (const ratio of [390 / 844, 0.75, 1.6, 2.4]) {
        const { width, height } = grid(ratio)
        const b = balloon(c, [], width, height)
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= width && b.y + b.h <= height, c.id)
        assert.ok(b.lines.every((line) => Array.from(line).length * 12 <= b.w - 16))
        assert.equal(b.lines.join('').replaceAll(' ', ''), c.text.replaceAll(' ', ''))
      }
    }
})

test('explicit speakers share a bubble and a hidden actor never receives a pointer', () => {
  const c = { speaker: '吕秀才、白展堂、郭芙蓉、李大嘴', text: '放心去飞' }
  const names = voicesFor(c, [])
  const heads = names.map((name, i) => ({ name, x: 24 + 44 * i, y: 120, r: 6, active: true, clear: true }))
  assert.deepEqual(
    balloon(c, heads, 180, 240).tails.map((t) => t.name),
    names,
  )
  heads[1].clear = false
  assert.ok(balloon(c, heads, 180, 240).tails.every((t) => t.name !== '白展堂'))
  assert.deepEqual(voicesFor({ ...c, direction: '画外音' }, names), [])
  assert.deepEqual(balloon(c, [], 180, 240).tails, [])
})

test('an anchored card avoids the face and stays within the frame near each edge', () => {
  for (const x of [21, 90, 159])
    for (const y of [30, 120, 215]) {
      const b = balloon(
        { speaker: '佟湘玉', text: '门口有客人' },
        [{ name: '佟湘玉', active: true, clear: true, x, y, r: 13 }],
        180,
        240,
      )
      assert.ok(b.x >= 0 && b.x + b.w <= 180 && b.y >= 0 && b.y + b.h <= 240)
      assert.ok(x + 13 < b.x || x - 13 > b.x + b.w || y + 13 < b.y || y - 13 > b.y + b.h)
      assert.ok(Math.hypot(b.tails[0].x - x, b.tails[0].y - y) <= 20)
    }
})
