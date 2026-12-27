import http from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { dialogueFile } from './dub.js'
import { production, root } from './production.js'

const { episodes, paths, entries } = production()
// Use the local mix here. Public builds verify and encode their own source.
for (const data of episodes.values()) {
  if (!data.fullDub) continue
  const file = dialogueFile(paths.get(data.dub), data.end - data.start, join(root, '.cache'))
  paths.delete(data.dub)
  data.dub = 'dub-' + data.ep + '.mp3'
  paths.set(data.dub, file)
}
const types = {
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webm': 'audio/webm',
  '.wav': 'audio/wav',
  '.png': 'image/png',
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
  if (name === 'catalog.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(entries))
  }
  const match = name.match(/^episode-(\d+)\.json$/)
  if (match || name === 'episode.json') {
    const episode = episodes.get(Number(match?.[1] ?? url.searchParams.get('ep') ?? 1))
    if (!episode) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(episode))
  }
  const path = paths.get(name)
  if (!path || !existsSync(path)) {
    res.writeHead(404)
    return res.end()
  }
  const size = statSync(path).size
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start = Number(range?.[1] ?? 0),
    end = Math.min(size - 1, Number(range?.[2] || size - 1))
  if (start > end) {
    res.writeHead(416, { 'Content-Range': 'bytes */' + size })
    return res.end()
  }
  if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  res.writeHead(range ? 206 : 200, {
    'Content-Type': types[extname(path)],
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
  })
  const stream = createReadStream(path, { start, end })
  res.on('close', () => stream.destroy())
  stream.pipe(res)
})
server.listen(Number(process.env.PORT || 4181), '127.0.0.1', () => {
  console.log('同福客栈  http://127.0.0.1:' + server.address().port)
})
