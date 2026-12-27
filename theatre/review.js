// Local-only evidence. This file, the source recording and the resulting HTML
// are all excluded from production.js's public asset allowlist.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadEpisode } from './episode.js'
import { recording, root } from './production.js'
import { sequences } from './routes.js'
import { block } from './stage.js'
import { planFor } from './company.js'

const ep = Number(process.argv[2] ?? 2)
const episode = loadEpisode(ep)
const times = process.argv.slice(3).map(Number)
const checks = times.length
  ? times.map((at) => [at])
  : ep === 2
    ? sequences.flatMap((plan) => plan.evidence)
    : ep > 2
      ? episode.scenes.flatMap((sc) => planFor(sc).evidence)
      : episode.scenes.map((sc) => [sc.start])
if (checks.some(([at]) => !(at >= episode.start && at < episode.end))) throw Error('Invalid review time')
const video = recording(ep)
if (!video) throw Error('Missing local recording. Set EP' + ep + '_VIDEO.')
const escape = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const xyz = (p) => p.map((v) => v.toFixed(2)).join(', ')
const folder = join(root, '.cache')
mkdirSync(folder, { recursive: true })
const output = join(folder, 'review-' + ep + '.html')
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
  page.on('pageerror', (err) => {
    throw err
  })
  await page.goto('http://127.0.0.1:' + (Number(process.env.PORT) || 4181) + '/?ep=' + ep + '&inspect')
  await page.waitForSelector('main[data-frame]')
  await page.addStyleTag({ content: 'main > :not(#screen){visibility:hidden!important}' })
  const rows = []
  for (const [at, id, action] of checks) {
    const sc = episode.scenes.findLast((s) => s.start <= at)
    const shot = block(sc, at)
    const cue = id ? sc.cues.find((c) => c.id === id) : shot.cue
    const actual = await page.locator('#seek').evaluate((el, at) => {
      el.value = at
      el.dispatchEvent(new Event('input'))
      const stage = document.querySelector('main')
      return { at: Number(stage.dataset.frame), lens: stage.dataset.lens }
    }, at)
    if (Math.abs(actual.at - at) > 0.001) throw Error('Player failed to seek to ' + at)
    const render = await page.locator('#screen').screenshot()
    const source = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-ss',
      String(at),
      '-i',
      video,
      '-an',
      '-frames:v',
      '1',
      '-vf',
      'scale=560:-2',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-q:v',
      '3',
      '-',
    ])
    const cast = Object.entries(shot.cast)
      .map(
        ([name, p]) =>
          '<li>' +
          escape(name) +
          '　' +
          xyz([p.x, p.y, p.z]) +
          '　' +
          (p.knock ? '敲门' : p.walk ? '移动' : p.freeze ? '定身' : p.bed ? '卧床' : '') +
          '</li>',
      )
      .join('')
    rows.push(`<article><h2>${at.toFixed(3)} s　${escape(action ?? sc.place)}　<small>${escape(shot.camera ?? '自动机位')}</small></h2>
      <div><img alt="原片" src="data:image/jpeg;base64,${source.toString('base64')}">
      <img alt="舞台" src="data:image/png;base64,${render.toString('base64')}"></div>
      <h3>${escape(cue?.id)}　${escape(cue?.speaker)}　${escape(cue?.direction)}　${escape(cue?.script)}</h3>
      <p>当前字幕　${escape(shot.talking ? shot.cue.text : '—')}　门扇　${Math.round(100 * (shot.props?.door ?? 1))}%</p>
      <p>摄影机 XYZ　${escape(actual.lens)}</p><ul>${cast}</ul>
      <details><summary>本场剧本动作</summary>${escape(sc.actions.join(' · '))}</details></article>`)
  }
  writeFileSync(
    output,
    `<!doctype html><meta charset="utf-8"><title>第 ${ep} 回 · 调度核对</title>
    <style>body{margin:auto;max-width:1100px;background:#111725;color:#e1ebff;font:16px/1.6 system-ui}
    article{margin:20px;padding:24px;background:#1b2538;break-inside:avoid}div{display:grid;grid-template-columns:4fr 5fr;gap:8px}
    h2,h3,p{margin:6px 0}h2{color:#ffdf8f}img{width:100%;align-self:center}ul{columns:2;padding-left:20px}
    p,li,small{font-variant-numeric:tabular-nums;color:#b4d5ec}summary{cursor:pointer}</style>
    <h1>第 ${ep} 回 · 原片与舞台调度</h1>${rows.join('')}`,
  )
  console.log(output)
} finally {
  await browser.close()
}
