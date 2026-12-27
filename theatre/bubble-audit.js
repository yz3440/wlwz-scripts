import { chromium } from 'playwright-core'
import { writeFileSync, mkdirSync } from 'node:fs'
import { loadEpisode, staged } from './episode.js'

// Pose and project in the browser, including actual costumes, shutters, set and props.
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
const base = 'http://127.0.0.1:' + (process.env.PORT || 4181)
const summary = []
mkdirSync('.cache', { recursive: true })
try {
  for (const ep of process.argv[2] ? [+process.argv[2]] : staged) {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
    page.on('pageerror', (e) => {
      throw e
    })
    await page.goto(`${base}/?ep=${ep}&inspect&cc=bubble`)
    await page.waitForSelector('main[data-frame]')
    const cues = loadEpisode(ep).scenes.flatMap((s) => s.cues)
    for (const [width, height] of [
      [960, 600],
      [390, 520],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      const result = await page.evaluate(
        ({ cues, hz }) => {
          window.dispatchEvent(new Event('resize'))
          const issues = [],
            stats = {
              frames: 0,
              adjusted: 0,
              crowd: 0,
              partial: 0,
              missing: 0,
              offstage: 0,
              covered: 0,
              edge: 0,
            }
          for (const c of cues) {
            const times = hz
              ? Array.from({ length: Math.ceil((c.end - c.start) * hz) }, (_, i) => c.start + i / hz)
              : [c.start, (c.start + c.end) * 0.5, c.end - 0.001]
            for (const t of times) {
              if (t >= c.end) continue
              const f = window.measureBubble(t, !hz)
              if (!f) throw Error('No cue at ' + t)
              const { heads, plan, names } = f
              stats.frames++
              if (f.adjusted) stats.adjusted++
              if (!names.length) {
                stats.offstage++
                continue
              }
              const visible = heads.filter((h) => h.active && h.clear)
              const absent = names.filter((n) => !visible.some((p) => p.name === n))
              const problem = []
              if (absent.length) {
                if (c.speaker === '众人' && visible.length) stats.partial++
                else {
                  stats.missing++
                  problem.push('missing')
                }
              }
              if (c.speaker === '众人') stats.crowd++
              const { x, y, w, h } = plan
              if (x < 0 || y < 0 || x + w > f.width || y + h > f.height) {
                stats.edge++
                problem.push('edge')
              }
              if (
                visible.some((p) => p.x + p.r > x && p.x - p.r < x + w && p.y + p.r > y && p.y - p.r < y + h)
              ) {
                stats.covered++
                problem.push('covered')
              }
              if (plan.tails.some((t) => !visible.some((p) => p.name === t.name)))
                throw Error('Wrong tail at ' + t)
              if (problem.length && issues.length < 100) issues.push([t, c.id, c.speaker, absent, problem])
            }
          }
          return { stats, issues }
        },
        { cues, hz: Number(process.env.HZ) },
      )
      console.log(ep, width, height, JSON.stringify(result.stats))
      summary.push({ ep, width, height, cues: cues.length, ...result })
      writeFileSync('.cache/bubble-audit.json', JSON.stringify(summary, null, 2))
      if (result.issues.length) process.exitCode = 1
    }
    await page.close()
  }
} finally {
  await browser.close()
}
