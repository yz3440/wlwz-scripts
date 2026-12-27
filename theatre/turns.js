import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { readAlignment } from './episode.js'

// Match the speech archive's timing policy while preserving the recording's
// card numbers, including turns unique to the broadcast.
export function turns(ep) {
  const result = []
  const cues = readAlignment(ep).scenes.flatMap((s) => s.cues)
  for (const [i, c] of cues.entries()) {
    const start = Math.round(c.start * 1000),
      end = Math.round(c.end * 1000)
    const last = result.at(-1)
    if (last && last.end > start) throw Error(`Not in recording order: ${ep} ${i + 1}`)
    if (last && last.id.split('-c')[0] === c.id && start - last.end <= 450 && end - last.start <= 11500) {
      last.end = end
      last.text += '，' + c.text
    } else {
      const cast = c.cast ?? c.speaker.split('、')
      result.push({
        id: `${c.id}-c${i + 1}`,
        speaker: c.speaker,
        text: c.text,
        start,
        end,
        ...(cast.length > 1 ? { cast } : {}),
      })
    }
  }
  return result
}

if (process.argv[1]?.endsWith('/turns.js')) {
  const dest = process.argv[2] ?? '.cache/turns'
  mkdirSync(dest, { recursive: true })
  for (const ep of [7, 8, 9, 10]) {
    const rows = turns(ep)
    writeFileSync(join(dest, `${ep}.json`), JSON.stringify(rows, null, 2) + '\n')
    console.log(ep, rows.length, 'turns', rows[0].start, rows.at(-1).end)
  }
}
