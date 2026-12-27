// Clips use seconds on the recording clock. Sampling never advances state.
export const clamp = (x) => Math.min(1, Math.max(0, x))
export const smooth = (x) => {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}
export const mix = (a, b, u) => a + (b - a) * u
export const windowAt = (t, start, end, attack, release) =>
  smooth((t - start) / attack) * smooth((end - t) / release)
export const pulse = (t, at, width) => smooth(1 - Math.abs(t - at) / width)
export const ramp = (t, start, duration) => smooth((t - start) / duration)
export const hold = (t, a, b, d = 0.4) => ramp(t, a, d) - ramp(t, b, d)
const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x))
const rotate = (from, to, u) => from + angle(to - from) * u
// Short acceleration and braking ramps, cruise at constant speed between them.
function travel(u) {
  if (u > 0.5) return 1 - travel(1 - u)
  return (u < 0.12 ? (u * u) / 0.24 : u - 0.06) / 0.88
}
function check(start, end, previous, values) {
  if (![start, end, ...values].every(Number.isFinite) || start < previous - 1e-9 || end <= start)
    throw new Error('Invalid or overlapping animation at ' + start + '–' + end)
}

export const walk = (start, end, x, z, face, y) => ({ start, end, x, z, face, y })
export const turn = (start, end, face) => ({ start, end, face })
export function path([x, z, face, y = 0], ...moves) {
  check(0, 1, 0, [x, z, face, y])
  const first = { x, z, face, y }
  let from = first,
    last = -Infinity,
    distance = 0
  const clips = moves.map(({ start, end, x = from.x, z = from.z, y = from.y, face, steps }) => {
    const dx = x - from.x,
      dz = z - from.z
    const length = Math.hypot(dx, dz)
    const bearing = length ? Math.atan2(dx, dz) : from.face
    const to = { x, z, y, face: face ?? bearing }
    check(start, end, last, Object.values(to))
    const clip = { start, end, from, to, length, bearing, distance, steps }
    distance += length
    last = end
    from = to
    return clip
  })
  return (t) => {
    const clip = clips.findLast((m) => m.start <= t)
    if (!clip) return { ...first }
    const { start, end, from, to, length, bearing, distance, steps } = clip
    if (t >= end) return { ...to }
    const u = (t - start) / (end - start)
    if (!length)
      return { ...from, face: rotate(from.face, to.face, smooth(u)), y: mix(from.y, to.y, smooth(u)) }
    const p = travel(u),
      blend = Math.min(0.32, (end - start) / 2)
    const heading = rotate(from.face, bearing, smooth((t - start) / blend))
    return {
      x: mix(from.x, to.x, p),
      z: mix(from.z, to.z, p),
      y: mix(from.y, to.y, p),
      face: rotate(heading, to.face, smooth(1 - (end - t) / blend)),
      walk: true,
      stride: steps ? steps * p * Math.PI : ((distance + length * p) * Math.PI) / 0.59,
      ...(steps && {
        flight: { step: steps * p, count: steps, run: length / steps, rise: (to.y - from.y) / steps },
      }),
      gait: windowAt(t, start, end, 0.13, 0.13),
    }
  }
}

// One shoe stays over the nearest tread. The free shoe rises before passing
// the riser and comes down after it. The first and last contacts are half
// strides so both feet finish together at a turn or landing.
export function stairPose({ step, count, run, rise }, size, legLength) {
  const support = Math.round(step)
  const from = Math.max(0, support - 1),
    to = Math.min(count, support + 1)
  const start = Math.max(0, support - 0.5),
    end = Math.min(count, support + 0.5)
  const u = (step - start) / (end - start)
  const lift = (to - from) * Math.abs(rise)
  const clear = lift * (rise > 0 ? smooth(u / 0.42) : smooth((u - 0.58) / 0.42))
  const shoe = (at, height) => ({ forward: ((at - step) * run) / size, up: (height - step * rise) / size })
  const stance = shoe(support, support * rise)
  const swing = shoe(
    mix(from, to, smooth(u)),
    from * rise + Math.sign(rise) * clear + 0.07 * Math.sin(Math.PI * u),
  )
  const feet = support % 2 ? [swing, stance] : [stance, swing]
  // Lower the pelvis enough for the trailing leg to reach without stretching.
  const pelvis = Math.min(
    0,
    ...feet.map(({ forward, up }) => up + Math.sqrt(Math.max(0, legLength ** 2 - forward ** 2)) - legLength),
  )
  const legs = feet.map(({ forward, up }) => {
    const down = legLength + pelvis - up
    const knee = 2 * Math.acos(clamp(Math.hypot(forward, down) / legLength))
    return { hip: -Math.atan2(forward, down) - knee / 2, knee }
  })
  return { pelvis, legs }
}

// Scalar channels for hinges, posture, lighting and other persistent properties.
export const to = (start, end, value) => ({ start, end, value })
export const open = (a, b) => to(a, b, 1)
export const close = (a, b) => to(a, b, 0)
export function channel(initial, ...changes) {
  let previous = -Infinity,
    from = initial
  const clips = changes.map(({ start, end, value }) => {
    check(start, end, previous, [from, value])
    const clip = { start, end, from, value }
    from = value
    previous = end
    return clip
  })
  return (t) => {
    const c = clips.findLast((c) => c.start <= t)
    return c ? mix(c.from, c.value, ramp(t, c.start, c.end - c.start)) : initial
  }
}

// Layer transient gestures over the root path. Leave unused channels to speech.
export function gesture(key, start, end, amount = 1, fade = 0.23) {
  check(start, end, -Infinity, [amount, fade])
  if (!(fade > 0)) throw Error('Invalid gesture fade')
  const edge = Math.min(fade, (end - start) / 2)
  return (t, pose) => {
    if (t > start && t < end) pose[key] = amount * windowAt(t, start, end, edge, edge)
  }
}
export const reach = (...args) => gesture('reach', ...args)
export const point = (...args) => gesture('point', ...args)
export const crouch = (...args) => gesture('crouch', ...args)
export function knock(...contacts) {
  if (!contacts.length || contacts.some((t, i) => !Number.isFinite(t) || t <= contacts[i - 1]))
    throw new Error('Expected increasing knock times')
  const lift = gesture('knock', contacts[0] - 0.42, contacts.at(-1) + 0.36)
  return (t, pose) => {
    if (t <= contacts[0] - 0.42 || t >= contacts.at(-1) + 0.36) return
    lift(t, pose)
    if (pose.knock) pose.strike = Math.max(...contacts.map((at) => pulse(t, at, 0.16)))
  }
}
export function actor(route, channels = {}, ...gestures) {
  const entries = Object.entries(channels)
  return (t) => {
    const pose = route(t)
    for (const [key, value] of entries) pose[key] = typeof value === 'function' ? value(t) : value
    for (const apply of gestures) apply(t, pose)
    return pose
  }
}
// A ballistic arc can animate thrown props or a leap.
export function arc(t, start, end, from, dest, height) {
  const u = clamp((t - start) / (end - start))
  const position = from.map((v, i) => mix(v, dest[i], u))
  position[1] += 4 * height * u * (1 - u)
  return { position, u }
}

// Local right/up/forward offsets follow a carrier through turns. Blend to a
// fixed landing point for a handoff or set-down, even when seeking backwards.
export function carry(mark, [right, up, forward], rest, release = 0) {
  const s = Math.sin(mark.face),
    c = Math.cos(mark.face)
  return [
    mix(mark.x + right * c + forward * s, rest[0], release),
    mix(mark.y + up, rest[1], release),
    mix(mark.z - right * s + forward * c, rest[2], release),
  ]
}
