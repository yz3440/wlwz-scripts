import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { loadEpisode, released, staged } from './episode.js'
import { rounds } from './games.js'

const base = process.argv[2] ?? 'http://127.0.0.1:4181'
const preview = ['127.0.0.1', 'localhost'].includes(new URL(base).hostname)
const playable = preview ? staged : released
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const index = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const downloads = []
  index.on('request', (req) => {
    if (/episode-\d+\.json|three.*\.js|\.(mp3|wav|webm)$/.test(req.url())) downloads.push(req.url())
  })
  await index.goto(new URL('/', base).href)
  const rows = index.locator('#entries button')
  await rows.first().waitFor()
  const fonts = await index.evaluate(async () => {
    const faces = await document.fonts.load('12px "Fusion Pixel"', '同福客栈然药')
    return faces.map((face) => face.status)
  })
  assert.deepEqual(fonts, ['loaded'], 'Chinese pixel font should load')
  assert.ok(await rows.first().evaluate((row) => getComputedStyle(row).fontFamily.includes('Fusion Pixel')))
  assert.equal(await rows.count(), playable.length)
  await index.click('#all')
  assert.equal(await rows.count(), 80)
  await index.fill('#query', '80')
  assert.equal(await rows.count(), 1)
  assert.match(await rows.first().innerText(), /凌腾云/)
  if (!released.includes(80)) assert.equal(await rows.first().getAttribute('aria-disabled'), 'true')
  await index.fill('#query', '凌腾云')
  assert.ok(await index.locator('#entries [data-ep="80"]').count())
  await index.keyboard.press('Escape')
  assert.equal(await rows.count(), 80)
  await index.keyboard.press('Escape')
  assert.equal(await rows.count(), playable.length)
  assert.deepEqual(downloads, [])
  assert.ok(await index.locator('#available').evaluate((el) => el === document.activeElement))
  await index.keyboard.press('Shift+Backquote')
  await index.waitForSelector('#fxBypass')
  await index.locator('[data-preset="B"]').click()
  assert.equal(await index.inputValue('[data-control="crush"] input'), '0')
  await index.fill('[data-control="bits"] input', '5')
  await index.keyboard.press('Enter')
  assert.equal(await index.inputValue('[data-control="crush"] input'), '80')
  await index.keyboard.press('Backquote')
  assert.equal(await index.isVisible('#mixer'), false)
  await index.reload()
  await rows.first().waitFor()
  await index.keyboard.press('Backquote')
  await index.waitForSelector('#fxBypass')
  assert.equal(await index.inputValue('[data-control="bits"] input'), '5')
  // At 12 kHz on a 48 kHz device each 4-bit sample should last four frames.
  const audio = await index.evaluate(async () => {
    const ctx = new OfflineAudioContext(1, 512, 48000)
    await ctx.audioWorklet.addModule('./crush.js')
    const src = ctx.createBufferSource()
    src.buffer = ctx.createBuffer(1, 512, 48000)
    const x = src.buffer.getChannelData(0)
    for (let i = 0; i < 384; i++) x[i] = 0.7 * Math.sin(i * 0.17)
    const fx = new AudioWorkletNode(ctx, 'voice-crusher', { parameterData: { bits: 4, hz: 12000 } })
    src.connect(fx).connect(ctx.destination)
    src.start()
    return Array.from((await ctx.startRendering()).getChannelData(0))
  })
  for (const [n, value] of audio.entries()) {
    const held = n - (n % 4)
    const expected = held < 384 ? Math.round(0.7 * Math.sin(held * 0.17) * 8) / 8 : 0
    assert.ok(Math.abs(value - expected) < 1e-5, 'unexpected crusher sample ' + n)
  }
  await index.close()
  console.log('Menu, mixer keyboard controls, persistence and Web Audio sample test OK')

  for (const ep of playable) {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
    const errors = []
    const audio = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (/\.(mp3|webm|wav)$/.test(r.url())) audio.push(r.url())
    })
    const click = (id) => page.locator('#' + id).click()
    const pause = () => page.keyboard.press('Escape')

    await page.addInitScript(() => {
      window.tracks = []
      window.dubNodes = []
      window.webPeak = 0
      const source = AudioContext.prototype.createMediaElementSource
      AudioContext.prototype.createMediaElementSource = function (element) {
        window.dubNodes.push(window.tracks.indexOf(element))
        return source.call(this, element)
      }
      // Sample the final Web Audio output, including the compressor and roll-off.
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (node, ...args) {
        if (node === this.context.destination) {
          const meter = this.context.createAnalyser()
          connect.call(this, meter)
          const values = new Float32Array(meter.fftSize)
          function poll() {
            meter.getFloatTimeDomainData(values)
            for (const x of values) window.webPeak = Math.max(window.webPeak, Math.abs(x))
            if (window.webPeak < 0.01) requestAnimationFrame(poll)
          }
          poll()
        }
        return connect.call(this, node, ...args)
      }
      window.Audio = class extends window.Audio {
        constructor() {
          super()
          window.tracks.push(this)
        }
      }
    })
    const data = loadEpisode(ep)
    await page.goto(new URL('/?ep=' + ep + (ep === 6 ? '&cc=bubble' : ''), base).href)
    await page.waitForSelector('main:not([hidden]) #status[hidden]', { state: 'attached' })
    const online = await page.isVisible('#edition')
    const fullDub = (await page.evaluate(() => window.tracks[1].src !== '')) || online
    assert.equal(audio.length, 0, 'Title should not download audio')
    assert.deepEqual(await page.evaluate(() => window.dubNodes), [])
    await click('list')
    await page.locator('#chapters button').last().click()
    const at = data.scenes.at(-1).start
    await page.waitForFunction((at) => Number(document.querySelector('#seek').value) > at + 0.7, at)
    const audioTime = await page.evaluate((dub) => window.tracks[Number(dub)].currentTime, fullDub)
    assert.ok(Math.abs(audioTime + (fullDub ? data.start : 0) - at) < 10, 'audio should seek with the scene')
    await pause()
    await page.waitForSelector('#games')
    let position = Number(await page.inputValue('#seek'))
    assert.ok(position > at && position < at + 10, 'cold seek to final scene')
    if (ep === 6) {
      assert.equal(await page.locator('#cc').textContent(), '气泡')
      assert.equal(await page.isVisible('#bubble'), false)
      await click('config')
      for (const label of ['关', '对话框', '电影字幕', '气泡']) {
        await click('cc')
        assert.equal(await page.locator('#cc').textContent(), label)
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('tongfu:cc')), 'bubble')
      await click('done')
      await click('map')
      await click('upper')
      assert.equal(await page.getAttribute('#upper', 'aria-pressed'), 'true')
      const labels = await page.locator('#labels button').allTextContents()
      for (const name of ['楼梯', '回廊', '佟寝', '客房']) assert.ok(labels.includes(name), name)
      await click('back')
      await page.locator('#seek').evaluate((el) => {
        el.value = '735.72'
        el.dispatchEvent(new Event('input'))
      })
      await click('play')
      await page.waitForSelector('#bubble:not([hidden])')
      assert.match(await page.getAttribute('#bubble', 'aria-label'), /蕙兰父|白展堂/)
      await pause()
      await page.waitForSelector('#bubble', { state: 'hidden' })
      await page.locator('#seek').evaluate((el) => {
        el.value = '777'
        el.dispatchEvent(new Event('input'))
      })
      await click('play')
      await page.waitForFunction(() => Number(document.querySelector('#seek').value) > 780.6)
      await pause()
      const landing = Number(await page.inputValue('#seek'))
      const track = await page.evaluate((dub) => window.tracks[Number(dub)].currentTime, fullDub)
      assert.ok(landing < 790 && Math.abs(track + (fullDub ? data.start : 0) - landing) < 1)
      position = landing
      console.log('Upstairs plan, staircase and landing seek OK', landing)
    }
    await click('config')
    assert.equal(await page.isVisible('#dub'), !online && fullDub)
    if (!online && fullDub) {
      await click('dub')
      await click('done')
      await click('play')
      await page.waitForFunction((at) => Number(document.querySelector('#seek').value) > at + 0.6, position)
      await pause()
      await click('config')
      await click('dub')
    }
    await click('done')
    await page.waitForSelector('#games')
    const resume = await page.inputValue('#seek')
    await click('games')
    await click('reply')
    await page.waitForSelector('#answers button')
    assert.equal(await page.isVisible('#bubble'), false)
    const [first] = rounds(data, 'reply')
    await page.waitForFunction(
      (stop) => Math.abs(Number(document.querySelector('#seek').value) - stop) < 0.01,
      first.stop,
    )
    await page.keyboard.press('1')
    await click('replay')
    await page.waitForSelector('#advance')
    await pause()
    await page.waitForFunction((t) => document.querySelector('#seek').value === t, resume)
    await click('games')
    await click('recall')
    await click('skip')
    await page.waitForSelector('#answers button')
    // Skip updates the answer board immediately. The slider is written on the next frame.
    await page.waitForFunction(
      (stop) => Math.abs(Number(document.querySelector('#seek').value) - stop) < 0.01,
      rounds(data, 'recall')[0].stop,
    )
    await click('quit')
    await page.waitForFunction((t) => document.querySelector('#seek').value === t, resume)
    assert.deepEqual(
      await page.evaluate(() => window.dubNodes),
      fullDub ? [1] : [],
      'only one source on the dub',
    )
    if (fullDub)
      assert.ok(await page.evaluate(() => window.webPeak > 0.01), 'expected audible Web Audio output')
    else assert.ok(audio.some((url) => url.endsWith('audio-' + ep + '.webm')))
    if (online) assert.deepEqual(audio, [new URL('/dub-' + ep + '.mp3', base).href])
    await page.keyboard.press('Backquote')
    await page.waitForSelector('#fxLoop')
    if (fullDub)
      await page.waitForFunction(() => document.querySelector('#mixer .status').textContent === '实时处理')
    await page.keyboard.press('Escape')
    await click('browse')
    const entry = page.locator('#entries button[data-ep="' + ep + '"]')
    await entry.waitFor()
    assert.match(await entry.innerText(), /续看/)
    await entry.click()
    await page.waitForSelector('#restart')
    if (ep === 6) assert.equal(await page.locator('#cc').textContent(), '气泡')
    assert.equal(await page.inputValue('#seek'), resume)
    if (data.start === 0) {
      for (const [query, expected] of [
        ['&at=', resume],
        ['&at=%20', resume],
        ['&at=bad', resume],
        ['&at=-1', resume],
        ['&at=99999', resume],
        ['&at=0', '0'],
        ['&at=1001.92', '1001.92'],
        ['', resume],
      ]) {
        await page.goto(new URL('/?ep=' + ep + query, base).href)
        await page.waitForSelector('main:not([hidden]) #status[hidden]', { state: 'attached' })
        await page.waitForFunction((t) => document.querySelector('#seek').value === t, expected)
        assert.equal(await page.isVisible('#restart'), expected !== '0')
      }
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(
      'Episode',
      ep,
      'Web Audio, late seek, audio controls, quiz, reply replay and position restore OK',
      position,
    )
  }
} finally {
  await browser.close()
}
