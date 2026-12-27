import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { loadEpisode } from './episode.js'
const later = process.argv.includes('--later')
const dir = later ? '.cache/later-preview' : '.cache/bubble-preview'
mkdirSync(dir, { recursive: true })
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args])
const clips = later
  ? [
      [7, 9.64, 12.16, [9.75, 10.27]],
      [7, 981.8, 984.6, [982.63]],
      [8, 87.6, 90.52, [89.2]],
      [8, 1165.6, 1168.6, [1166.31, 1167.2]],
      [9, 1671.8, 1674.8, [1673.14]],
      [9, 2520.56, 2523.56, [2522.39]],
      [10, 675.2, 678.2, [676.6, 677]],
      [10, 1182.6, 1185.6, [1184.7]],
      [10, 1984.2, 1986.92, [1985.82]],
    ]
  : [
      [2, 94.68, 99.08, [94.8, 95.6, 98.05]],
      [3, 1099.52, 1101.64, [1099.85]],
      [5, 1367.8, 1373.08, [1369.1, 1372.6]],
      [6, 734.48, 738.2, [734.8, 735.95, 737.48]],
      [6, 741.8, 748.08, [742.1, 744.6, 747]],
    ]
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
const movie = process.argv.includes('--movie')
try {
  for (const [index, [ep, start, end, stills]] of clips.entries()) {
    const page = await browser.newPage({ viewport: { width: 540, height: 720 } })
    page.on('pageerror', (e) => {
      throw e
    })
    await page.goto(`http://127.0.0.1:${process.env.PORT || 4181}/?ep=${ep}&inspect&cc=bubble#portrait`)
    await page.waitForSelector('main[data-frame]')
    await page.evaluate(async () => {
      await document.fonts.load('12px "Fusion Pixel"', '同福客栈')
      const canvas = document.createElement('canvas'),
        c = canvas.getContext('2d')
      canvas.width = 180
      canvas.height = 240
      c.imageSmoothingEnabled = false
      window.captureBubble = (t) => {
        window.reviewBubble(t)
        const b = document.querySelector('#bubble')
        c.drawImage(document.querySelector('#screen'), 0, 0, 180, 240)
        if (!b.hidden) c.drawImage(b, 0, 0, 180, 240)
        return canvas.toDataURL('image/png').split(',')[1]
      }
    })
    for (const t of stills) {
      const [image, points, lens] = await page.evaluate((t) => {
        const f = window.measureBubble(t, true)
        return [
          window.captureBubble(t),
          (f?.heads ?? [])
            .filter((p) => p.active)
            .map((p) => [
              p.name,
              Math.round(p.x),
              Math.round(p.y),
              Math.round(p.r),
              p.facing.toFixed(2),
              !!p.clear,
            ]),
          document.querySelector('main').dataset.lens,
        ]
      }, t)
      console.log(t, JSON.stringify(points), lens)
      writeFileSync(`${dir}/still-${ep}-${t}.png`, Buffer.from(image, 'base64'))
    }
    if (movie) {
      const n = Math.round((end - start) * 25)
      for (let i = 0; i < n; i++) {
        const image = await page.evaluate((t) => window.captureBubble(t), start + i / 25)
        writeFileSync(`${dir}/frame-${i}.png`, Buffer.from(image, 'base64'))
      }
      ffmpeg(
        '-framerate',
        '25',
        '-i',
        `${dir}/frame-%d.png`,
        '-ss',
        String(start - loadEpisode(ep).start),
        '-t',
        String(n / 25),
        '-i',
        `dist/dub-${ep}.mp3`,
        '-vf',
        'scale=720:960:flags=neighbor,setsar=1',
        '-af',
        `afade=t=in:d=.04,afade=t=out:st=${n / 25 - 0.06}:d=.06`.replaceAll('d=.', 'd=0.'),
        '-frames:v',
        String(n),
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '19',
        '-preset',
        'fast',
        '-c:a',
        'aac',
        '-ar',
        '48000',
        `${dir}/${index}.mp4`,
      )
    }
    await page.close()
  }
} finally {
  await browser.close()
}
ffmpeg(
  '-pattern_type',
  'glob',
  '-i',
  dir + '/still-*.png',
  '-vf',
  'tile=4x3',
  '-frames:v',
  '1',
  dir + '/sheet.png',
)
if (movie) {
  writeFileSync(dir + '/clips.txt', clips.map((_, i) => `file '${i}.mp4'`).join('\n'))
  ffmpeg(
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    dir + '/clips.txt',
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    dir + '/bubble.mp4',
  )
}
