import { mix, ramp } from './animation.js'

// Tabletop footprints on the hall plan, shared by set construction and clearance tests.
export const hallTables = [
  [0.55, 0.23, 3.88, 1.53],
  ...[
    [-2.65, 2.75],
    [0, 3.46],
    [3.31, 2.87],
    [-2.5, 4.98],
    [3.06, -3.36],
    [5.61, -3.43],
  ].map(([x, z]) => [x, z, 1.35, 1.35]),
]
export const cut = (at, camera, move) => ({ at, camera, move })
export const dolly = (start, end, camera) => ({ start, end, camera })
export const frame = (eye, aim, fov, ...subjects) => ({ eye, aim, fov, subjects })

// Compile once. A camera cut never owns or changes the cast.
export function sequence({ start, end, cast, props = {}, marks = {}, cameras, cuts, evidence = [] }) {
  const tracks = Object.entries(cast)
  const objects = Object.entries(props)
  if ([...tracks, ...objects].some(([, track]) => typeof track !== 'function'))
    throw Error('Expected a sampled track')
  for (const [key, position] of Object.entries(marks))
    if (Object.hasOwn(cast, key) || position.length !== 3 || !position.every(Number.isFinite))
      throw Error('Invalid mark ' + key)
  if (!(start < end) || cuts[0]?.at !== start || !tracks.length) throw new Error('Incomplete sequence')
  for (const [key, { eye, aim, fov, subjects }] of Object.entries(cameras)) {
    if (
      eye.length !== 3 ||
      aim.length !== 3 ||
      ![...eye, ...aim, fov].every(Number.isFinite) ||
      fov <= 0 ||
      fov > 95 ||
      Math.hypot(eye[0] - aim[0], eye[2] - aim[2]) < 0.01 ||
      !subjects.length ||
      subjects.some((name) => !Object.hasOwn(cast, name) && !Object.hasOwn(marks, name))
    )
      throw new Error('Invalid camera ' + key)
  }
  cuts.forEach(({ at, camera, move }, i) => {
    const until = cuts[i + 1]?.at ?? end
    if (
      !Object.hasOwn(cameras, camera) ||
      !(at < until) ||
      (move &&
        !(
          Object.hasOwn(cameras, move.camera) &&
          at <= move.start &&
          move.start < move.end &&
          move.end <= until
        ))
    )
      throw new Error('Invalid shot at ' + at)
  })
  function sample(t) {
    const { at, camera, move } = cuts.findLast((c) => c.at <= t) ?? cuts[0]
    const read = (list) => Object.fromEntries(list.map(([name, track]) => [name, track(t)]))
    const people = read(tracks)
    const resolve = (shot) => shot.follow?.(t, people) ?? shot
    const base = resolve(cameras[camera])
    const target = move ? resolve(cameras[move.camera]) : base
    const u = move ? ramp(t, move.start, move.end - move.start) : 0
    const vector = (key) => base[key].map((v, i) => mix(v, target[key][i], u))
    return {
      cast: people,
      props: read(objects),
      marks,
      wide: true,
      camera,
      cut: at,
      eye: vector('eye'),
      aim: vector('aim'),
      fov: mix(base.fov, target.fov, u),
      subjects: u < 0.5 ? base.subjects : target.subjects,
    }
  }
  return { start, end, cast, cuts, cameras, evidence, sample }
}

// The same vertical field of view is used by playback and the audit projector.
export const lensFor = (fov, aspect, close = false) =>
  Math.min(95, fov * (close ? 1 : Math.max(1, 1.38 / aspect) ** 0.55))
