// Offline geometry audit. The frame review is still required for silhouettes,
// hand contacts, set dressing and whether an action agrees with the recording.
import { PerspectiveCamera, Vector3, Line3 } from 'three'
import { pathToFileURL } from 'node:url'
import { loadEpisode, staged } from './episode.js'
import { planFor } from './company.js'
import { guestTable, upperWalls, upperY, insideRect, wallBetween } from './inn.js'
import { block } from './stage.js'
import { lensFor, hallTables } from './blocking.js'
import { sequences, byScene } from './routes.js'
import { threshold } from './bedroom.js'

const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
const position = ({ x, y, z }) => [x, y, z]
export function head(name, p) {
  const angle = (p.recline ?? 0) * 1.42
  const height = name === '莫小贝' ? 1.23 : 1.58
  const rise = height - 0.84 * Number(p.bed ?? 0) - 0.74 * (1 - Math.cos(0.97 * Number(p.crouch ?? 0)))
  return new Vector3(
    p.x,
    p.y + rise * Math.cos(angle) - 0.33 * Number(p.sit ?? 0),
    p.z - rise * Math.sin(angle),
  )
}
export function project(shot, aspect) {
  const camera = new PerspectiveCamera(lensFor(shot.fov, aspect), aspect, 0.04, 100)
  camera.position.set(...shot.eye)
  camera.lookAt(...shot.aim)
  camera.updateMatrixWorld()
  const heads = Object.entries(shot.cast).map(([name, p]) => [name, head(name, p)])
  const targets = [...heads, ...Object.entries(shot.marks ?? {}).map(([key, p]) => [key, new Vector3(...p)])]
  return Object.fromEntries(
    targets.map(([name, target]) => {
      const { x, y, z } = target.clone().project(camera)
      const ray = new Line3(camera.position, target)
      const blocker = heads.find(
        ([other, point]) =>
          other !== name && ray.closestPointToPoint(point, true, new Vector3()).distanceTo(point) < 0.21,
      )
      const k = (threshold.x - camera.position.x) / (target.x - camera.position.x)
      const wall =
        shot.props?.door !== undefined &&
        k > 0 &&
        k < 0.9999 &&
        (shot.props.door < 0.85 || Math.abs(ray.at(k, new Vector3()).z - threshold.z) > threshold.width / 2)
      return [
        name,
        {
          x,
          y,
          visible: Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1,
          blocked:
            wall || (shot.props?.items && wallBetween(shot.eye, target.toArray())) ? 'wall' : blocker?.[0],
        },
      ]
    }),
  )
}

export function audit(
  episode,
  { sample = block, from = episode.start, to = episode.end, aspects = [1.6, 0.56] } = {},
) {
  const errors = [],
    review = [],
    seen = new Set()
  let prev,
    frames = 0,
    directed = 0,
    last = new Map()
  for (const scene of episode.scenes) {
    const start = Math.max(from, scene.start),
      end = Math.min(to, scene.end)
    if (end <= start) continue
    const assigned = new Set(),
      framed = new Set()
    const plan = episode.ep === 2 ? byScene.get(scene.n) : episode.ep > 2 ? planFor(scene) : undefined
    for (let i = 0; i < Math.ceil((end - start) * 25 - 1e-7); i++) {
      const t = start + i / 25
      const shot = sample(scene, t)
      const { cast, eye, aim, fov, camera, cut, props } = shot
      const names = Object.keys(cast)
      const managed = !!plan
      const continuous = prev && (prev.scene === scene || (managed && prev.plan === plan))
      frames++
      if (managed) directed++
      const flag = (reason, hard = true) => {
        const key = scene.n + '/' + reason
        if (!last.has(key) || last.get(key) < t - 0.06)
          (hard ? errors : review).push({ scene: scene.n, t: +t.toFixed(3), camera, reason })
        last.set(key, t)
      }
      if (![...eye, ...aim, fov].every(Number.isFinite) || distance(eye, aim) < 0.05 || fov <= 0 || fov > 95)
        flag('invalid camera', true)
      if ((!managed || episode.ep > 2) && framed.size < names.length) {
        const view = project(shot, 1.6)
        for (const name of names) if (view[name].visible && !view[name].blocked) framed.add(name)
      }
      if (managed) {
        const expected = plan.cuts.findLast((c) => c.at <= t)
        if (!expected || cut !== expected.at || camera !== expected.camera || !shot.subjects?.length)
          flag('undeclared camera')
        if (
          (episode.ep === 2 || 'door' in props) &&
          (!Number.isFinite(props.door) || props.door < 0 || props.door > 1)
        )
          flag('invalid door')
        if (shot.wide !== true || shot.focus) flag('automatic camera override')
        if (
          episode.ep === 2 &&
          Math.abs(eye[0] - threshold.x) < 0.15 &&
          Math.abs(eye[2] - threshold.z) > threshold.width / 2
        )
          flag('camera in wall')
        for (const name of Object.keys(plan.cast)) if (!cast[name]) flag('missing track ' + name)
        for (const aspect of aspects) {
          const view = project(shot, aspect)
          for (const name of shot.subjects ?? []) {
            const p = view[name]
            if (!p?.visible) flag('outside ' + aspect + ' ' + name)
            else if (p.blocked) flag('occluded ' + name + ' by ' + p.blocked)
            else seen.add(plan.start + name)
          }
        }
      }
      if (continuous) {
        const dt = t - prev.t
        if (
          cut === prev.shot.cut &&
          (distance(eye, prev.shot.eye) > dt * 6 ||
            distance(aim, prev.shot.aim) > dt * 8 ||
            Math.abs(fov - prev.shot.fov) > dt * 60)
        )
          flag('camera discontinuity')
        for (const name of new Set([...names, ...Object.keys(prev.shot.cast)])) {
          const a = prev.shot.cast[name],
            b = cast[name]
          if (!a || !b) flag((a ? 'disappears ' : 'appears ') + name)
          else if (distance(position(a), position(b)) > 5 * dt + 0.001) flag('jump ' + name)
        }
      }
      for (const [i, name] of names.entries()) {
        assigned.add(name)
        const p = cast[name]
        if (!position(p).every(Number.isFinite)) flag('invalid mark ' + name, true)
        for (const other of names.slice(i + 1)) {
          const q = cast[other]
          if (Math.abs(p.y - q.y) <= 1.35 && Math.hypot(p.x - q.x, p.z - q.z) < 0.95)
            flag('collision ' + name + '/' + other, true)
        }
        if (scene.place === '大堂' && scene.time !== '黑背景' && p.y < 0.65) {
          for (const [x, z, w, d] of hallTables)
            if (Math.abs(p.x - x) < w / 2 + 0.2 && Math.abs(p.z - z) < d / 2 + 0.2)
              flag('table ' + name, true)
        }
        if (episode.ep > 2 && p.y >= upperY - 0.02 && p.z < -5.1) {
          if (upperWalls.some((w) => insideRect(p.x, p.z, w, 0.17))) flag('upper wall ' + name)
          if (insideRect(p.x, p.z, guestTable, 0.16)) flag('tea table ' + name)
        }
        if (episode.ep === 2) {
          if (
            Math.abs(p.x - threshold.x) < 0.29 &&
            (Math.abs(p.z - threshold.z) > threshold.width / 2 - 0.28 || props.door < 0.9)
          )
            flag('blocked crossing ' + name)
          if (Math.abs(p.x - 14.4) < 1.39 && Math.abs(p.z + 7.53) < 0.91) flag('table ' + name)
          if (
            p.strike > 0.94 &&
            (props.door > 0 ||
              Math.abs(p.x - 11.23) > 0.1 ||
              Math.abs(p.z - threshold.z) > 0.4 ||
              Math.sin(p.face) < 0.95)
          )
            flag('missed knock ' + name)
        }
      }
      if (shot.talking)
        for (const name of shot.speakers) if (!cast[name]) flag('missing speaker ' + name, true)
      prev = { scene, shot, t, plan }
    }
    if ((!plan || episode.ep > 2) && scene.start === start && scene.end === end)
      for (const name of assigned)
        if (!framed.has(name))
          review.push({ scene: scene.n, t: start, reason: 'never in base camera ' + name })
    for (const cue of scene.cues)
      if (cue.start < end && cue.end > start && cue.speaker !== '众人')
        for (const name of cue.speaker.split('、'))
          if (!assigned.has(name)) errors.push({ scene: scene.n, t: cue.start, reason: 'unassigned ' + name })
  }
  for (const plan of episode.ep === 2 ? sequences : []) {
    if (from > plan.start || to < plan.end) continue
    for (const name of Object.keys(plan.cast))
      if (!seen.has(plan.start + name)) errors.push({ reason: 'never framed ' + name })
    for (const [at, id] of plan.evidence) {
      const sc = episode.scenes.find((s) => s.start <= at && at < s.end)
      if (!sc?.cues.some((c) => c.id === id && c.start <= at + 3 && c.end >= at - 4))
        errors.push({ t: at, reason: 'stale script reference ' + id })
    }
  }
  return { frames, directed, errors, review }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const ep of process.argv[2] ? [+process.argv[2]] : staged) {
    const { frames, directed, errors, review } = audit(loadEpisode(ep))
    console.log({ ep, frames, directed, errors: errors.length, review: review.length })
    for (const [label, issues] of [
      ['ERROR', errors],
      ['REVIEW', review],
    ])
      for (const item of issues) console.log(label, item.scene, item.t, item.camera ?? '-', item.reason)
    if (errors.length) process.exitCode = 1
  }
}
