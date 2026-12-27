// Compile a scene once. Timed dialogue, explicitly silent witnesses, the
// choreography and the camera can then all be queried in any order.
import { actor, arc, carry, channel, gesture, hold, ramp, knock, mix, to } from './animation.js'
import { sequence, cut, frame } from './blocking.js'
import { travel, upperY, wallBetween } from './inn.js'
import { scores } from './direction.js'
import { laterScore } from './later.js'

const hall = [
  [-0.5, 1.66, 0.68],
  [0.88, 1.68, -0.58],
  [1.6, -0.95, -0.44],
  [0.13, -1, 0.01],
  [-1.3, -0.92, 0.47],
  [-1.94, 1.59, 0.99],
  [2.42, 1.56, -0.98],
  [-2.34, 0.1, 1.12],
  [3.25, 0.05, -1.07],
  [4.42, 0.4, -1.22],
  [3.71, -1.08, -0.54],
  [-3.62, 0.11, 1.07],
]
const outside = [
  [9.1, 1.43, 2.28],
  [9.03, 0.11, 0.79],
  [8.04, 0.77, 1.53],
  [8.1, 2, 1.94],
  [8.06, -0.53, 1.06],
  [9.33, 2.68, 2.42],
  [9.44, -1.16, 0.67],
  [10.33, 1.85, 2.92],
  [10.43, 0.41, 0.12],
]
const sketch = [
  [-0.63, 0, 0.6],
  [0.63, 0, -0.6],
  [-1.88, -0.25, 0.84],
  [1.88, -0.25, -0.84],
  [0, -1.38, 0],
  [1.32, -1.64, -0.2],
]
const marks = {
  大堂: hall,
  过场: sketch,
  黑背景: sketch,
  客栈门口: outside,
  客栈外: outside,
  尚儒客站门口: outside,
  巷口: outside,
  平谷飞龙影视基地: hall,
  男寝: [
    [-4.31, -15.24, 0.84],
    [-2.03, -15.19, -0.86],
    [-3.22, -14.13, 0.14],
    [-4.6, -13.88, 0.85],
    [-1.7, -13.83, -1.13],
  ],
  佟寝: [
    [-3.95, -7.47, 0.81],
    [-2.84, -7.29, -0.81],
    [-1.76, -6.91, -1.06],
  ].map((p) => [...p, upperY]),
  屋顶: [
    [-0.68, 0, 0.84, 6.5],
    [0.68, 0, -0.84, 6.5],
    [2.02, 0, -1.13, 6.5],
  ],
  女寝: [
    [16.57, -9.16, 0.71],
    [17.78, -9.22, -0.83],
    [15.06, -9.66, 0.82],
    [14, -10.51, 1.21],
    [13.78, -9.16, 0.9],
    [15.68, -8.44, 1.1],
  ],
  后院: [
    [5.44, -9.31, 0.65],
    [6.77, -9.3, -0.68],
    [7.99, -9.09, -0.87],
    [4.14, -9.64, 1.15],
    [9.12, -9.62, -1.08],
    [8.41, -10.64, -0.39],
    [7.46, -8.27, -1.68],
  ],
  厨房: [
    [-3.82, -9.75, 0.68],
    [-2.5, -9.79, -0.53],
    [-1.18, -9.93, -1.01],
    [-4.74, -10.75, 0.55],
    [-3.23, -10.97, 0.17],
    [-1.95, -11, 0.07],
    [-0.02, -10.02, -1.31],
  ],
  客房: [
    [-4.6, -13.69, 0.76],
    [-2.13, -13.72, -0.8],
    [-3.34, -12.39, 0.35],
    [-4.64, -12.42, 0.85],
    [-2, -12.41, -0.95],
    [-5.57, -13.06, 0.8],
    [-0.93, -13.31, -0.93],
    [-5.61, -11.55, 0.95],
  ].map((p) => [...p, upperY]),
}
const plans = new WeakMap()
const roles = (text) => (text && text !== '众人' ? text.split('、') : [])
const sample = (cast, t) => Object.fromEntries(Object.entries(cast).map(([name, track]) => [name, track(t)]))
export function facePoint(name, p) {
  const a = 1.42 * (p.recline ?? 0)
  const h =
    (name === '莫小贝' ? 1.23 : 1.58) -
    0.84 * Number(p.bed ?? 0) -
    0.74 * (1 - Math.cos(0.97 * (p.crouch ?? 0)))
  return [p.x, p.y + h * Math.cos(a) - 0.33 * Number(p.sit ?? 0), p.z - h * Math.sin(a)]
}

// Maintain screen direction across singles. A shorter reverse angle clears a
// foreground actor, a wall or the jamb in a crowded room.
function compose(name, mode, cast, times, direction) {
  const [distance, height, drop, fov] = {
    close: [1.28, 0.14, 0.13, 36],
    medium: [2.12, 0.33, 0.3, 40],
    two: [2.95, 0.52, 0.36, 43],
    master: [4.26, 0.96, 0.46, 49],
    group: [3.52, 0.83, 0.4, 55],
    stairs: [3.12, 0.58, 0.37, 46],
    insert: [1.68, 0.93, 0.57, 45],
    bedside: [1.75, 1.48, 0.07, 49],
  }[mode]
  const start = cast[name](times[0])
  const angle =
    direction ?? (start.walk || mode === 'stairs' ? 0.48 : Math.max(-1.12, Math.min(1.12, start.face * 0.74)))
  const candidates = [angle, 0, angle - 0.51, angle + 0.51, -0.91, 0.91, -1.51, 1.51, 2.1, -2.1, Math.PI]
  const views = times.map((t) => sample(cast, t))
  let best = Infinity,
    lens
  for (const d of [distance, Math.min(1.65, distance), 1.08]) {
    for (const yaw of candidates) {
      const dx = d * Math.sin(yaw),
        dz = d * Math.cos(yaw),
        dy = (height * d) / distance
      let score = 0
      for (const people of views) {
        const [x, y, z] = facePoint(name, people[name])
        const eye = [x + dx, y + dy, z + dz]
        if (wallBetween(eye, [x, y, z]) || eye[2] >= 5.89 || (eye[2] < -6 && eye[1] < 3.35 && eye[2] > -6.2))
          score += 10
        for (const [other, p] of Object.entries(people)) {
          if (name === other) continue
          const [u, v, w] = facePoint(other, p)
          const f = ((u - x) * dx + (w - z) * dz) / (d * d)
          if (
            f > 0 &&
            f < 1.22 &&
            Math.hypot(u - x - dx * f, w - z - dz * f) < 0.34 &&
            v > y + dy * f - 0.36 &&
            v < y + dy * f + 1.51
          )
            score++
        }
        if (score >= best) break
      }
      if (score < best) {
        best = score
        lens = (t, people) => {
          const [x, y, z] = facePoint(name, people[name])
          return frame([x + dx, y + dy, z + dz], [x, y - (drop * d) / distance, z], fov, name)
        }
      }
      if (!best) break
    }
    if (!best) break
  }
  return { ...lens(times[0], views[0]), follow: lens, obstructed: best > 0 }
}

function camerasFor(sc, cast, score) {
  const first = Object.keys(cast)[0]
  const shots = new Map()
  function choose(t, name, mode, yaw) {
    if (!cast[name]) throw Error('Missing subject ' + name + ' at ' + t)
    if (t >= sc.start && t < sc.end) shots.set(t, { name, mode, yaw })
  }
  const overrides = score.views ?? []
  choose(sc.start, first, 'master')
  let next = sc.start + 3.4,
    index = 0
  for (const c of sc.cues) {
    if (c.start < next || overrides.some(([a, b]) => c.start >= a && c.start < b)) continue
    const speaker = roles(c.speaker)[0] ?? first
    const mode =
      c.speaker.includes('、') || c.speaker === '众人'
        ? 'master'
        : ['medium', 'two', 'close', 'medium', 'master'][index++ % 5]
    choose(c.start, speaker, mode)
    next = Math.max(c.end - 0.08, c.start + (mode === 'close' ? 1.2 : 2.85))
  }
  for (const [a, b, name, mode = 'two', yaw] of overrides) {
    choose(Math.max(a, sc.start), name, mode, yaw)
    if (b < sc.end && !overrides.some(([start]) => start === b))
      choose(b, roles(sc.cues.findLast((c) => c.start <= b)?.speaker)[0] ?? first, 'medium')
  }
  const cameras = {},
    cuts = []
  const sorted = [...shots.keys()].sort((a, b) => a - b)
  function cover(t, end, { name, mode, yaw }) {
    const key = mode + ' · ' + name + ' · ' + (cuts.length + 1)
    const times = [t]
    const step = sc.place === '客房' ? 0.04 : 0.2
    for (let u = t + step; u < end; u += step) times.push(u)
    times.push(end - 0.0001)
    const camera = compose(name, mode, cast, times, yaw)
    // If a doorway cannot be seen from a single side for the whole shot, cut
    // across it. The route and the action continue independently of the lens.
    if (camera.obstructed && end - t > 1.2) {
      const mid = (t + end) / 2
      cover(t, mid, { name, mode, yaw })
      cover(mid, end, { name, mode, yaw })
      return
    }
    cameras[key] = camera
    cuts.push(cut(t, key))
  }
  for (const [i, t] of sorted.entries()) cover(t, sorted[i + 1] ?? sc.end, shots.get(t))
  return { cameras, cuts }
}

function performance(sc, name, initial, score, index) {
  const blocking = score.paths?.[name] ?? [initial]
  const route = travel(blocking[0], blocking.slice(1))
  const poses = (score.actions ?? [])
    .filter(([role]) => role === name)
    .map(([, key, a, b, v = 1, fade = 0.22]) => (key === 'knock' ? knock(a, b) : gesture(key, a, b, v, fade)))
  const wardrobe = score.outfit?.[name] ?? scores[sc.ep]?.wardrobe?.[name]
  const base = actor(route, { listen: true, outfit: wardrobe }, ...poses)
  const loads = (score.items ?? []).filter((obj) => obj.carrier === name && obj.heavy)
  return (t) => {
    const mark = base(t)
    for (const item of loads) {
      const strength = hold(t, item.pick - 0.46, item.drop, 0.46)
      if (strength < (mark.holdLoad ?? 0)) continue
      mark.holdLoad = strength
      if (strength) {
        mark.lookDown = strength * 0.8
        mark.lean = strength * 0.11
      }
    }
    if (sc.time === '黑背景') {
      const phase = (t - sc.start) * 1.18 + Math.PI * index
      mark.x = 0.72 * Math.cos(phase)
      mark.z = 0.72 * Math.sin(phase)
      mark.face = Math.atan2(-mark.x, -mark.z)
      mark.dance = 1
      mark.walk = true
      mark.stride = phase * 3.2
    }
    return mark
  }
}

// World-space hand-off endpoints are sampled on the same clock as the carrier.
// During approach and release the load eases away from a stationary mark.
export function itemPose(item, cast, t) {
  const { at, carrier, offset = [0, 1, 0.5], pick, drop, rest = at, flight, spin = 0 } = item
  let position = at,
    yaw = item.yaw ?? 0,
    tilt = 0
  if (carrier) {
    const hand = cast[carrier]
    const u = pick === undefined ? 1 : ramp(t, pick - 0.46, 0.46)
    const v = drop === undefined ? 0 : ramp(t, drop, 0.46)
    position = carry(hand, offset, rest ?? [0, 0, 0], v)
    if (u < 1) position = position.map((p, i) => mix(at[i], p, u))
    yaw += hand.face * (u - v)
  }
  if (flight) {
    const [a, b, dest, h] = flight
    const result = arc(t, a, b, position, dest, h)
    position = result.position
    tilt = spin * result.u
  }
  return { position, yaw, tilt }
}

export function planFor(sc) {
  if (plans.has(sc)) return plans.get(sc)
  const score = sc.ep >= 7 ? laterScore(sc) : scores[sc.ep]?.[sc.n]
  if (!score) throw Error('Missing direction for ' + sc.ep + '.' + sc.n)
  const names = score.cast.split(' ')
  const layout = marks[sc.time] ?? marks[sc.place]
  const cast = {}
  for (const [i, name] of names.entries()) {
    if (!layout?.[i] && !score.paths?.[name]) throw Error('Missing mark ' + sc.ep + '.' + sc.n + ' ' + name)
    cast[name] = performance(sc, name, layout?.[i], score, i)
  }
  for (const c of sc.cues)
    for (const name of roles(c.speaker)) if (!cast[name]) throw Error('Missing ' + name + ' in ' + c.id)
  const evidence = (score.evidence ?? []).map(([t, observation]) => [
    t,
    (sc.cues.findLast((c) => c.start <= t) ?? sc.cues[0])?.id,
    observation,
  ])
  const plan = sequence({ start: sc.start, end: sc.end, cast, ...camerasFor(sc, cast, score), evidence })
  if (score.guestDoor) {
    const [initial, ...changes] = score.guestDoor
    plan.guestDoor = channel(initial, ...changes.map(([a, b, value]) => to(a, b, value)))
  }
  plan.items = score.items ?? []
  plan.score = score
  plans.set(sc, plan)
  return plan
}

export function stageCompany(sc, t) {
  const plan = planFor(sc)
  const shot = plan.sample(t)
  const cue = sc.cues.findLast((c) => c.start <= t) ?? sc.cues[0]
  const speakers = cue?.cast ?? (cue?.speaker === '众人' ? Object.keys(shot.cast) : roles(cue?.speaker))
  const talking = !!cue && t >= cue.start && t < cue.end
  const items = []
  for (const item of plan.items) {
    if (t < item.start || t >= item.end) continue
    items.push({
      kind: item.kind,
      grip: item.heavy ? item.carrier : undefined,
      socket: item.socket,
      ...itemPose(item, shot.cast, t),
    })
  }
  shot.props.items = items
  if (plan.score.door) shot.props.door = ramp(t, ...plan.score.door)
  if (plan.guestDoor) shot.props.guestDoor = plan.guestDoor(t)
  const place = plan.score.sets?.findLast(([at]) => t >= at)?.[1]
  return { ...shot, place, cue, speakers, talking }
}
