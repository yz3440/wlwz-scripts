// Check the release locally and compare the published audio to the exact local export.
import { readFileSync, readdirSync, statSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { released } from './episode.js'
import { rounds } from './games.js'

export async function verify(base) {
  const remote = /^https?:/.test(base)
  if (!remote) {
    let bytes = 0
    const files = readdirSync(base)
    assert.ok(files.length <= 20000, 'Too many assets for the Worker')
    const allowed = new Set(released.map((ep) => 'dub-' + ep + '.mp3'))
    for (const file of files) {
      assert.ok(
        allowed.has(file) ||
          /\.(js|css|html|png|txt)$/.test(file) ||
          file === '_headers' ||
          file === 'fusion-pixel-12px-zh_hans.woff2' ||
          file === 'catalog.json' ||
          released.some((ep) => file === 'episode-' + ep + '.json'),
        'Unexpected public file ' + file,
      )
      const info = lstatSync(join(base, file))
      assert.ok(info.isFile() && info.size > 0 && info.size <= 25 * 1024 ** 2, file)
      if (/\.(js|html|css|txt|json)$/.test(file)) {
        const text = readFileSync(join(base, file), 'utf8')
        assert.doesNotMatch(
          text,
          /\/Users\/|file:\/\/|\.venv\/|voices\/(?:data|models|renders)\/|BEGIN [A-Z ]*PRIVATE KEY|CLOUDFLARE_API_TOKEN|Authorization: Bearer /i,
          file,
        )
      }
      bytes += info.size
      if (file.endsWith('.mp3')) console.log(file, (info.size / 1024 ** 2).toFixed(2), 'MiB')
    }
    console.log(files.length, 'files,', (bytes / 1024 ** 2).toFixed(2), 'MiB total')
  }
  const read = async (file) => {
    if (!remote) return readFileSync(join(base, file || 'index.html'), 'utf8')
    const response = await fetch(new URL(file, base))
    assert.equal(response.status, 200, file)
    return response.text()
  }
  assert.match(await read(''), /id="screen"/)
  assert.match(await read('fusion-pixel-LICENSES.txt'), /SIL OPEN FONT LICENSE/)
  const font = 'fusion-pixel-12px-zh_hans.woff2'
  if (remote) {
    const res = await fetch(new URL(font, base), { method: 'HEAD' })
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type'), /^font\/woff2/)
  } else assert.equal(readFileSync(join(base, font)).toString('ascii', 0, 4), 'wOF2')
  const entries = JSON.parse(await read('catalog.json'))
  assert.deepEqual(
    entries.filter((e) => e.scenes).map((e) => e.ep),
    released,
  )
  for (const { ep, cover } of entries)
    if (cover) {
      assert.equal(cover, 'cover-' + ep + '.png')
      if (remote) assert.equal((await fetch(new URL(cover, base), { method: 'HEAD' })).status, 200)
      else assert.ok(statSync(join(base, cover)).size > 0)
    }
  const seen = new Set()
  for (const ep of released) {
    const data = JSON.parse(await read('episode-' + ep + '.json'))
    assert.equal(data.ep, ep)
    assert.equal(data.audio, null)
    assert.equal(data.fullDub, true)
    assert.equal(data.dub, 'dub-' + ep + '.mp3')
    if (remote) {
      for (const name of ['audio-' + ep + '.webm', 'audio-' + ep + '.mp3', 'dub-' + ep + '.wav']) {
        const response = await fetch(new URL(name, base), { method: 'HEAD' })
        assert.equal(response.status, 404, name)
      }
    }
    for (const mode of ['reply', 'recall']) rounds(data, mode)
    for (const file of [...Object.values(data.faces), data.dub, data.audio].filter(Boolean)) {
      if (seen.has(file)) continue
      seen.add(file)
      if (!remote) assert.ok(statSync(join(base, file)).size > 0, file)
      else if (file.endsWith('.png')) {
        const response = await fetch(new URL(file, base), { method: 'HEAD' })
        assert.equal(response.status, 200, file)
        assert.match(response.headers.get('content-type'), /^image\/png/)
      } else if (file.endsWith('.mp3')) {
        const res = await fetch(new URL(file, base))
        assert.equal(res.status, 200, file)
        assert.match(res.headers.get('content-type'), /^audio\/mpeg/)
        const bytes = Buffer.from(await res.arrayBuffer())
        assert.ok(
          bytes.equals(readFileSync(new URL('dist/' + file, import.meta.url))),
          file + ' differs from local build',
        )
      }
    }
    console.log(
      'Episode',
      ep,
      data.scenes.length,
      'scenes,',
      data.scenes.flatMap((s) => s.cues).length,
      'cues, games and media OK',
    )
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await verify(process.argv[2] ?? 'dist')
