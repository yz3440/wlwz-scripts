// Local inspection only. No source video frames or live player UI are in this reel.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './production.js'
import { loadEpisode } from './episode.js'

const dir = join(root, '.cache', 'highlights')
mkdirSync(dir, { recursive: true })
const fps = 25
const windows = [
  [3, 192.28, 200.64, '敲门'],
  [4, 647.84, 655.16, '母子问答'],
  [5, 728.96, 739.4, '屋顶交锋'],
  [6, 734.16, 741.12, '上层回廊'],
  [6, 775.4, 784.4, '抬箱上楼'],
]
const ffmpeg = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' })
const port = Number(process.env.PORT || 4181)
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const [index, [ep, from, to, label]] of windows.entries()) {
    if (process.argv[2] && Number(process.argv[2]) !== ep) continue
    const page = await browser.newPage({ viewport: { width: 720, height: 960 } })
    page.on('pageerror', (e) => {
      throw e
    })
    await page.goto(`http://127.0.0.1:${port}/?ep=${ep}&inspect#portrait`)
    await page.waitForSelector('main[data-frame]')
    const data = loadEpisode(ep)
    const frames = Math.round((to - from) * fps)
    const frameDir = join(dir, 'frames-' + index)
    mkdirSync(frameDir, { recursive: true })
    await page.evaluate(
      async ({ chapter, label, from, to, ep }) => {
        await document.fonts.load('12px "Fusion Pixel"', '同福客栈')
        const screen = document.querySelector('#screen'),
          seek = document.querySelector('#seek')
        const cues = (await (await fetch('episode-' + ep + '.json')).json()).scenes.flatMap((s) => s.cues)
        const film = document.createElement('canvas')
        film.width = 180
        film.height = 240
        const c = film.getContext('2d')
        c.imageSmoothingEnabled = false
        c.font = '12px "Fusion Pixel", sans-serif'
        c.textBaseline = 'top'
        window.capture = (time) => {
          seek.value = time
          seek.dispatchEvent(new Event('input'))
          if (Math.abs(Number(document.querySelector('main').dataset.frame) - time) > 0.002)
            throw Error('Missed frame ' + time)
          c.drawImage(screen, 0, 0, 180, 240)
          const cue = cues.findLast((q) => q.start <= time && q.end > time)
          c.fillStyle = '#151521dc'
          c.fillRect(0, 0, 180, 20)
          c.fillStyle = '#ffdb96'
          c.fillText(chapter + ' · ' + label, 6, 4)
          c.fillStyle = '#fff1d0'
          c.fillText(
            [Math.floor(time / 60), Math.floor(time % 60)].map((s) => String(s).padStart(2, '0')).join(':'),
            142,
            4,
          )
          c.fillStyle = '#f1c269'
          c.fillRect(0, 19, (180 * (time - from)) / (to - from), 1)
          if (cue) {
            const words = Array.from(cue.text)
            const lines = Math.ceil(words.length / 13),
              len = Math.ceil(words.length / lines)
            const y = 240 - lines * 15 - 26
            c.fillStyle = '#131a2aec'
            c.fillRect(4, y, 172, 236 - y)
            c.strokeStyle = '#c48e54'
            c.strokeRect(4.5, y + 0.5, 171, 235 - y)
            c.fillStyle = '#fdd086'
            c.fillText(cue.speaker, 11, y + 4)
            c.fillStyle = '#fef3d9'
            for (let j = 0; j < lines; j++)
              c.fillText(
                words
                  .slice(j * len, (j + 1) * len)
                  .join('')
                  .trim(),
                11,
                y + 19 + 15 * j,
              )
          }
          return film.toDataURL('image/png').split(',')[1]
        }
      },
      { chapter: data.title.split(' ')[0], label, ep, from, to },
    )
    for (let i = 0; i < frames; i++) {
      const encoded = await page.evaluate((t) => window.capture(t), from + i / fps)
      writeFileSync(join(frameDir, i + '.png'), Buffer.from(encoded, 'base64'))
    }
    await page.close()
    const mix = join(root, '../voices/renders/episode-' + ep + '-dub.wav')
    if (!existsSync(mix)) throw Error('Finish the local mix for episode ' + ep + ' first')
    ffmpeg([
      '-framerate',
      '25',
      '-i',
      join(frameDir, '%d.png'),
      '-ss',
      String(from - data.start),
      '-t',
      String(frames / fps),
      '-i',
      mix,
      '-vf',
      'scale=720:960:flags=neighbor,setsar=1',
      '-af',
      `afade=t=in:d=0.04,afade=t=out:st=${frames / fps - 0.06}:d=0.06`,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '20',
      '-preset',
      'fast',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-ar',
      '48000',
      join(dir, index + '.mp4'),
    ])
    console.log('Rendered', ep, from, to, frames, 'frames')
  }
} finally {
  await browser.close()
}
if (windows.every((_, i) => existsSync(join(dir, i + '.mp4')))) {
  writeFileSync(join(dir, 'clips.txt'), windows.map((_, i) => `file '${i}.mp4'`).join('\n'))
  const output = join(root, '.cache', 'tongfu-3-6.mp4')
  ffmpeg([
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    join(dir, 'clips.txt'),
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    output,
  ])
  console.log(output)
}
