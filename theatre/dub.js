// Keep the 14.7 kHz ADPCM texture of audition B in the delivery asset.
// All tone and dynamics processing lives in the browser (dialogue.js).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { encode } from '../voices/vag.mjs'

export function dialogueFile(source, duration, cache) {
  const hash = createHash('sha256')
    .update(readFileSync(source))
    .update(String(duration))
    .update(readFileSync(new URL(import.meta.url)))
    .update(readFileSync(new URL('../voices/vag.mjs', import.meta.url)))
    .digest('hex')
  mkdirSync(cache, { recursive: true })
  const path = join(cache, 'dialogue-' + hash + '.mp3')
  if (existsSync(path)) return path

  console.log('Encoding B at 14.7 kHz:', source)
  const rate = 14700
  const pcm = execFileSync('ffmpeg', [
    '-nostdin', '-v', 'error', '-i', source, '-map', '0:a:0', '-t', String(duration),
    '-ac', '1', '-ar', String(rate), '-f', 's16le', 'pipe:1',
  ], { maxBuffer: Math.ceil(duration + 1) * rate * 2 })
  const vag = encode(pcm, rate)
  const tmp = path + '.' + process.pid + '.mp3'
  execFileSync('ffmpeg', [
    '-nostdin', '-v', 'error', '-y', '-f', 'vag', '-i', 'pipe:0', '-map_metadata', '-1',
    '-t', String(duration), '-ar', '16000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', tmp,
  ], { input: vag })
  const actual = Number(execFileSync('ffprobe', [
    '-v', 'error', '-of', 'csv=p=0', '-show_entries', 'format=duration', tmp,
  ]))
  if (!(Math.abs(actual - duration) < 0.15)) throw Error('Dialogue duration mismatch: ' + actual + ' vs ' + duration)
  renameSync(tmp, path)
  return path
}
