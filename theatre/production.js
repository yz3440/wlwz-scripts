import { catalog } from './catalog.js'
import { existsSync, statSync, mkdirSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { released, staged, loadEpisode } from './episode.js'

import { portraits } from './portraits.js'
import { turns } from './turns.js'

export const root = dirname(fileURLToPath(import.meta.url))

export function recording(ep) {
  const file = 'episode-' + ep + '.webm'
  const paths = [process.env['EP' + ep + '_VIDEO'], resolve(root, '../video', file)]
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: root,
      encoding: 'utf8',
    }).trim()
    paths.push(resolve(common, '../video', file))
  } catch {
    /* exported checkout */
  }
  const source = paths.find((p) => p && existsSync(p))
  return source
}
function soundtrack(source, ep) {
  if (!source) return
  try {
    const cache = resolve(root, '.cache')
    mkdirSync(cache, { recursive: true })
    const { size, mtimeMs } = statSync(source)
    const out = resolve(cache, 'ep' + ep + '-' + size + '-' + Math.floor(mtimeMs) + '.webm')
    if (!existsSync(out)) {
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', source, '-map', '0:a:0', '-c:a', 'copy', out])
    }
    return out
  } catch (e) {
    console.warn('Audio unavailable', e.message)
  }
}
// Only browser dependencies and selected media may cross this boundary.
export function production({ publicBuild = false } = {}) {
  const paths = new Map(),
    faces = {}
  const episodes = new Map()
  for (const ep of publicBuild ? released : staged) {
    const source = recording(ep)
    const assets = portraits(source, resolve(root, '.cache'), ep, publicBuild)
    Object.assign(faces, assets.faces)
    for (const [key, value] of assets.paths) paths.set(key, value)
    const audio = publicBuild ? null : soundtrack(source, ep)
    const episode = loadEpisode(ep)
    const masters = ep < 7 ? process.env.WLWZ_PROFILE_MASTERS : process.env.WLWZ_TEN_MASTERS
    const mix = resolve(
      (publicBuild && masters) || resolve(root, '../voices/renders'),
      'episode-' + ep + (publicBuild ? '-public' : '-dub'),
    )
    const dub = 'dub-' + ep + '.wav'
    const track = 'audio-' + ep + '.webm'
    if (audio) paths.set(track, audio)
    const preview = resolve(root, '../voices/renders/opening-synthetic.wav')
    const fullDub = existsSync(mix + '.wav') && existsSync(mix + '.json')
    if (fullDub) {
      paths.set(dub, mix + '.wav')
      const cues = episode.scenes.flatMap((s) => s.cues)
      const lines = JSON.parse(readFileSync(mix + '.json', 'utf8'))
      if (publicBuild) {
        if (!lines.length || lines.some((r) => !['synthetic', 'subtitle'].includes(r.source)))
          throw Error('Public mix must contain only synthesized dialogue or silence')
        if (ep >= 7) {
          const expected = turns(ep)
          if (
            lines.length !== expected.length ||
            lines.some((r, i) =>
              ['id', 'speaker', 'text', 'start', 'end'].some((key) => r[key] !== expected[i][key]),
            )
          )
            throw Error('Mismatched master turns for episode ' + ep)
        }
      }
      for (const r of lines) {
        const cue = cues[Number(r.id.split('-c').at(-1)) - 1]
        if (
          !cue ||
          r.id.split('-c')[0] !== cue.id ||
          r.speaker !== cue.speaker ||
          Math.round(cue.start * 1000) !== r.start
        )
          throw Error('Stale dub, rebuild from aligned episode ' + ep)
      }
      episode.jaws = lines.map(({ mix_start, speaker, jaw }) => ({ start: mix_start / 1000, speaker, jaw }))
    } else if (!publicBuild && ep === 1 && existsSync(preview)) paths.set(dub, preview)
    episodes.set(ep, {
      ...episode,
      faces,
      dub: paths.has(dub) ? dub : null,
      fullDub,
      audio: audio ? track : null,
    })
  }
  // Keep local guest portraits out of the original two performances.
  const originalFaces = Object.fromEntries(
    Object.entries(faces).filter(([, key]) => !/^ep(?:[3-9]|10)-/.test(key)),
  )
  for (const [ep, data] of episodes) {
    data.faces =
      ep <= 2
        ? originalFaces
        : Object.fromEntries(
            Object.entries(faces).filter(
              ([, key]) => !/^ep(?:[3-9]|10)-/.test(key) || key.startsWith('ep' + ep + '-'),
            ),
          )
  }
  const entries = catalog(episodes)
  for (const entry of entries) {
    const cover = 'cover-' + entry.ep + '.png'
    if (entry.scenes && existsSync(resolve(root, cover))) {
      entry.cover = cover
      paths.set(cover, resolve(root, cover))
    }
  }
  const files = [
    'fusion-pixel-12px-zh_hans.woff2',
    'fusion-pixel-LICENSES.txt',
    'inn.png',
    'library.js',
    'boot.js',
    'games.js',
    'challenge.js',
    'stage2.js',
    'company.js',
    'bubbles.js',
    'speaker-view.js',
    'direction.js',
    'later.js',
    'inn.js',
    'objects.js',
    'animation.js',
    'blocking.js',
    'bedroom.js',
    'routes.js',
    'hall.js',
    'props.js',
    'index.html',
    'style.css',
    'player.js',
    'dialogue.js',
    'crush.js',
    'mixer.js',
    'tweakpane-LICENSE.txt',
    'psx.js',
    'renderer-check.html',
    'renderer-check.js',
    'set.js',
    'actors.js',
    'stage.js',
    'model.js',
    'cinema.js',
    'motion.js',
    'menu.js',
  ]

  for (const file of files) paths.set(file, resolve(root, file))
  paths.set('tweakpane.js', resolve(root, 'node_modules/tweakpane/dist/tweakpane.min.js'))
  paths.set('three.js', resolve(root, 'node_modules/three/build/three.module.min.js'))
  paths.set('three-LICENSE.txt', resolve(root, 'node_modules/three/LICENSE'))
  return { episodes, paths, entries }
}
