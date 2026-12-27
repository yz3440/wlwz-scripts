import { dialogueFile } from './dub.js'
import { copyFileSync, mkdtempSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { production, root } from './production.js'
import { verify } from './check.js'

const { episodes, paths, entries } = production({ publicBuild: true })
const output = join(root, 'dist')
const dir = mkdtempSync(join(root, '.cache/site-'))

try {
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(entries))
  for (const [file, path] of paths) {
    if (/\.(js|html|css|png|txt|woff2)$/.test(file)) copyFileSync(path, join(dir, file))
  }
  for (const [ep, data] of episodes) {
    if (!data.fullDub) throw Error('Missing full dub for ' + ep)
    const master = paths.get(data.dub)
    const check =
      ep < 7 && !process.env.WLWZ_PROFILE_MASTERS
        ? [join(root, '../voices/verify.py'), '--public']
        : [
            join(root, 'validate_master.py'),
            master,
            String(Math.round(data.start * 1000)),
            String(Math.round(data.end * 1000)),
          ]
    execFileSync(join(root, '../.venv/bin/python'), check, {
      env: { ...process.env, WLWZ_EPISODE: String(ep), PYTHONOPTIMIZE: '0' },
      stdio: 'inherit',
    })
    const dub = 'dub-' + ep + '.mp3'
    const encoded = dialogueFile(paths.get(data.dub), data.end - data.start, join(root, '.cache'))
    copyFileSync(encoded, join(dir, dub))
    writeFileSync(join(dir, 'episode-' + ep + '.json'), JSON.stringify({ ...data, audio: null, dub }))
  }
  writeFileSync(
    join(dir, '_headers'),
    '/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  X-Content-Type-Options: nosniff\n',
  )
  writeFileSync(join(dir, 'robots.txt'), 'User-agent: *\nDisallow: /\n')
  await verify(dir)
  rmSync(output, { recursive: true, force: true })
  renameSync(dir, output)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
