// Keep model work local. A plan is available for any matched episode, even
// before the production has a cast, blocking or a quiz.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { released, staged, readAlignment, loadEpisode } from './episode.js'
import { recording, root } from './production.js'
import { rounds } from './games.js'
import { block } from './stage.js'

const [, , id, task = 'plan'] = process.argv
const ep = Number(id)
if (!Number.isInteger(ep) || ep < 1 || !['plan', 'dub', 'public', 'verify'].includes(task))
  throw Error('Use npm run episode -- <number> [plan|dub|public|verify]')
if (task !== 'plan' && !staged.includes(ep)) throw Error('This episode has no local performance yet')
if (task === 'public' && !released.includes(ep)) throw Error('This episode is local only')

function voice(script, ...args) {
  execFileSync(resolve(root, '../.venv/bin/python'), ['voices/' + script + '.py', ...args], {
    cwd: resolve(root, '..'),
    stdio: 'inherit',
    env: { ...process.env, WLWZ_EPISODE: String(ep), HF_HUB_OFFLINE: '1' },
  })
}

function plan() {
  const snapshot = readAlignment(ep)
  const scenes = snapshot.scenes.map(({ n, place, time, cues, actions }) => ({
    n,
    place,
    time,
    actions,
    firstCue: cues[0]?.start ?? null,
    lastCue: cues.at(-1)?.end ?? null,
    speakers: [...new Set(cues.map((c) => c.speaker))],
    cues,
  }))
  const dest = resolve(root, '.cache', 'plan-' + ep + '.json')
  mkdirSync(resolve(root, '.cache'), { recursive: true })
  writeFileSync(dest, JSON.stringify({ ep, title: snapshot.title, scenes }, null, 2))
  console.log(
    snapshot.title,
    recording(ep) ? 'recording ready' : 'recording missing',
    staged.includes(ep) ? 'staged' : 'needs staging',
  )
  console.table(
    scenes.map((s) => ({
      scene: s.n,
      place: s.place,
      first: s.firstCue,
      last: s.lastCue,
      cues: s.cues.length,
      roles: s.speakers.length,
    })),
  )
  console.log(
    'Review untimed scenes against the recording:',
    scenes.filter((s) => !s.cues.length).map((s) => s.n),
  )
  console.log(dest)
}

if (task === 'plan') plan()
else {
  const episode = loadEpisode(ep)
  for (const mode of ['reply', 'recall']) rounds(episode, mode)
  for (const scene of episode.scenes)
    for (const cue of scene.cues) {
      const shot = block(scene, (cue.start + cue.end) / 2)
      if (!shot.talking || shot.cue !== cue) throw Error('Check blocking for ' + cue.id)
    }
  if (task === 'dub') {
    voice('episode', '--batch', '24')
    voice('mix')
    voice('listen')
  }
  if (task === 'public') {
    voice('episode', '--ensemble')
    voice('mix', '--public')
  }
  if (task === 'verify' && !released.includes(ep)) {
    const duration = Number(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-select_streams',
        'a:0',
        '-show_entries',
        'format=duration',
        '-of',
        'csv=p=0',
        recording(ep),
      ]),
    )
    if (!(duration >= episode.end)) throw Error('Missing or short recording')
    if (existsSync(resolve(root, '../voices/renders/episode-' + ep + '-dub.json'))) voice('verify', '--dub')
    else console.log('Original track covers the performance. No synthetic mix is registered.')
  } else voice('verify', task === 'public' ? '--public' : '--dub')
}
