import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { encode } from '../voices/vag.mjs'
import { dialogueEffect } from './dialogue.js'

test('B uses mono SPU blocks with continuous history and a padded last block', () => {
  const hz = 14700
  const x = Buffer.alloc(hz * 2)
  for (let i = 0; i < hz; i++) {
    const phase = 2 * Math.PI * i / hz
    x.writeInt16LE(Math.round(9000 * Math.sin(224 * phase) + 4200 * Math.sin(1781 * phase)), 2 * i)
  }
  const partial = x.subarray(0, x.length - 10)
  const data = encode(partial, hz)
  assert.equal(data.readUInt32BE(16), hz)
  assert.equal(data.length, 48 + 16 * Math.ceil(partial.length / 56))
  assert.equal(data.at(-15), 1)
  const decoded = execFileSync('ffmpeg',
    ['-v', 'error', '-f', 'vag', '-i', 'pipe:0', '-f', 's16le', 'pipe:1'], { input: data })
  assert.equal(decoded.length, x.length)
  let signal = 0, noise = 0
  for (let p = 0; p < partial.length; p += 2) {
    const original = partial.readInt16LE(p)
    signal += original ** 2
    noise += (decoded.readInt16LE(p) - original) ** 2
  }
  assert.ok(10 * Math.log10(signal / noise) > 25)
  assert.ok(noise > 0)
})

test('without Web Audio the dub retains native media playback', () => {
  const element = { src: 'dub.mp3', muted: false }
  dialogueEffect(element)()
  assert.deepEqual(element, { src: 'dub.mp3', muted: false })
})
