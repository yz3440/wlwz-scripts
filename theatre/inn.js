// Actor coordinates are [x,z,facing,y]. The stairs and routes share the top
// surface of each tread. The cross-gallery continues around Tong's room.
import { path, walk } from './animation.js'

export const upperY = 3.36
export const stairs = {
  foot: [-0.74, -2.31, 1.57, 0],
  turn: [-3.31, -2.31, 1.57, upperY / 2],
  landing: [-3.31, -5.48, 0, upperY],
  corner: [-0.44, -5.48, 0, upperY],
  passage: [-0.44, -9.35, 0, upperY],
  threshold: [-3.31, -9.35, Math.PI, upperY],
  inside: [-3.31, -11.3, Math.PI, upperY],
}
const route = Object.values(stairs)
export const treads = Array.from({ length: 16 }, (_, i) => {
  const flight = Math.floor(i / 8),
    a = route[flight],
    b = route[flight + 1]
  const u = ((i % 8) + 1) / 8
  return { x: a[0] + u * (b[0] - a[0]), z: a[1] + u * (b[1] - a[1]), y: ((i + 1) * upperY) / 16, flight }
})

// Walk a named section in either direction. Slow down at the turn without
// resetting the stride phase. A rest can be inserted at any named waypoint.
export function traverse(a, b, begin, end) {
  const i = route.indexOf(stairs[begin]),
    j = route.indexOf(stairs[end])
  if (i < 0 || j < 0 || i === j) throw Error('Unknown or empty inn route')
  const segment = route.slice(Math.min(i, j), Math.max(i, j) + 1)
  if (j < i) segment.reverse()
  const runs = segment.slice(1).map(([x, z, , y], n) => {
    const p = segment[n]
    return { x, z, y, length: Math.hypot(x - p[0], z - p[1], y - p[3]) }
  })
  const total = runs.reduce((sum, r) => sum + r.length, 0)
  let t = a
  return runs.map(({ x, z, y, length }, n) => {
    const at = t
    t += ((b - a) * length) / total
    const clip = walk(at, t, x, z, undefined, y)
    if (y !== segment[n][3]) clip.steps = Math.round((Math.abs(y - segment[n][3]) * treads.length) / upperY)
    return clip
  })
}

export function travel(mark, moves) {
  const start = typeof mark === 'string' ? stairs[mark] : mark
  const clips = []
  let last = start
  for (const [a, b, dest] of moves) {
    const next = typeof dest === 'string' ? stairs[dest] : dest
    if (!next) throw Error('Missing inn mark ' + dest)
    const prev = Object.keys(stairs).find((name) => stairs[name] === last)
    if (prev && typeof dest === 'string') clips.push(...traverse(a, b, prev, dest))
    else clips.push(walk(a, b, ...next))
    last = next
  }
  return path(start, ...clips)
}

// Rectangle footprints [centre X, centre Z, width, depth]. The south-facing
// guest entrance and the passage around the corner share a clear lane.
export const upperWalls = [
  [-7, -13, 0.16, 14],
  [0.5, -13, 0.16, 14],
  [-3.25, -20, 7.5, 0.16],
  [-5.59, -6.18, 2.82, 0.16],
  [-1.76, -6.18, 1.36, 0.16],
  [-1.08, -7.37, 0.16, 2.38],
  [-4.04, -8.56, 5.92, 0.16],
  [-5.61, -10.16, 2.78, 0.16],
  [-0.95, -10.16, 2.9, 0.16],
  [-3.25, -16.6, 7.5, 0.16],
]
export const guestTable = [-3.4, -13.78, 1.52, 0.86]
export const guestSeat = [-3.4, -15.38, 4.95, 1.45]
export function insideRect(x, z, [cx, cz, w, d], pad = 0) {
  return Math.abs(x - cx) < w / 2 + pad && Math.abs(z - cz) < d / 2 + pad
}

// Segment/box clipping on the walkable upper storey. Also used to choose a
// reverse angle when the doorway or a foreground face cuts across the lens.
// The tall gallery supports can cross the upstairs lens near the landing.
export const postXs = [-5.55, -0.41, 2.21, 5.74]
const posts = postXs.map((x) => [x, -4.83, 0.42, 0.42, 0, 5.17])
const upstairs = [...upperWalls.map(([x, z, w, d]) => [x, z, w, d, upperY, upperY + 3.65]), ...posts]
// The first pass projected the face correctly but sometimes looked through
// the facade, laundry, a post, or the kitchen wall. Keep lower floors out of
// the roof and upper-room checks, and the ivory sketches out of the inn.
const lower = [
  [0, 6, 14, 0.31, 0, 5],
  [-7, -7, 0.4, 26, 0, 5],
  [-4.18, -6, 5.64, 0.34, 0, 3.25],
  [2.11, -6, 3.42, 0.34, 0, 3.25],
  [6.2, -6, 1.6, 0.34, 0, 3.25],
  [-0.48, -5.88, 1.7, 0.24, 1.96, 3.42],
  [4.61, -5.88, 1.7, 0.24, 1.96, 3.42],
  [0.5, -7.46, 0.3, 2.92, 0, 3.65],
  [0.5, -12.63, 0.3, 4.36, 0, 3.65],
  [-1.82, -13, 4.64, 0.33, 0, 3.65],
  [7.23, -12.18, 7.82, 0.15, 1.24, 2.57],
  [12, -7.62, 0.34, 4, 0, 3.65],
  [12, -15.58, 0.34, 8.84, 0, 3.65],
  [15.79, -5.84, 7.53, 0.3, 0, 3.65],
  [15.79, -13.32, 7.53, 0.3, 0, 3.65],
  [19.6, -9.6, 0.31, 7.4, 0, 3.65],
  [13, 0.64, 0.32, 12.95, 0, 5.36],
  [8.24, -5.91, 2.16, 0.42, 0, 3.65],
  [11.59, -5.91, 2.08, 0.42, 0, 3.65],
  ...[-1, 1].flatMap((s) => [
    [7.13, 0.6 + s * 3.74, 0.76, 5.68, 0, 5],
    [8.02, 0.6 + s * 2.55, 0.59, 0.7, 1.55, 3.4],
  ]),
  ...posts,
  ...[2.22, 3.74].map((x) => [x, -10.6, 0.24, 0.25, 0, 2.92]),
]
export function wallBetween(a, b) {
  const blocks = Math.min(a[1], b[1]) >= upperY ? upstairs : lower
  return blocks.some(([x, z, w, d, base, top]) => {
    if (base >= Math.max(a[1], b[1]) || top <= Math.min(a[1], b[1])) return false
    let low = 0,
      high = 1
    for (const [i, c, r] of [
      [0, x, w / 2],
      [1, (base + top) / 2, (top - base) / 2],
      [2, z, d / 2],
    ]) {
      const delta = b[i] - a[i]
      if (!delta) {
        if (Math.abs(a[i] - c) > r) return false
        continue
      }
      const u = (c - r - a[i]) / delta,
        v = (c + r - a[i]) / delta
      low = Math.max(low, Math.min(u, v))
      high = Math.min(high, Math.max(u, v))
      if (low >= high) return false
    }
    return true
  })
}
