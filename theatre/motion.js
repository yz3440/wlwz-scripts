// Performance is sampled in recording time. No state carries across seeks.
import { smooth, windowAt, pulse } from './animation.js'
const signals = [1490.06, 1490.26, 1490.56, 1496.1, 1496.3, 1496.6]
const aliases = {
  小郭: '郭芙蓉',
  掌柜: '佟湘玉',
  掌柜的: '佟湘玉',
  大嘴: '李大嘴',
  小贝: '莫小贝',
  秀才: '吕秀才',
  老白: '白展堂',
  老邢: '邢育森',
}
export function reaction(cue, name) {
  return cue.reactions
    .filter(
      ({ reactor }) => reactor === '众人' || reactor.split('、').some((s) => (aliases[s] ?? s) === name),
    )
    .map((r) => r.description)
    .join(' ')
}
export function eyeBeat(t, name, frozen) {
  if (frozen) return name === '郭芙蓉' ? Math.max(...signals.map((at) => pulse(t, at, 0.11))) : 0
  const phase = name.codePointAt(0) % 31
  const period = 3.1 + phase * 0.042,
    u = (t + phase * 0.397) % (period * 3)
  return Math.max(...[0.18, period + 0.52, period + 0.79, period * 2 - 0.07].map((at) => pulse(u, at, 0.145)))
}
function facing(shot, mark, speaker, face) {
  const others = Object.values(shot.cast).filter((p) => p !== mark)
  const distance = (p) => Math.hypot(p.x - mark.x, p.z - mark.z)
  const target = speaker && speaker !== mark ? speaker : others.sort((a, b) => distance(a) - distance(b))[0]
  if (!target) return 0
  const diff = Math.atan2(target.x - mark.x, target.z - mark.z) - face
  return Math.min(1.12, Math.max(-1.12, Math.atan2(Math.sin(diff), Math.cos(diff))))
}
export function perform(sc, shot, t, name) {
  const { cast, eye, cue, speakers } = shot,
    m = cast[name]
  const phase = (name.codePointAt(0) % 31) * 0.43
  const a = t * 1.87 + phase
  const face = m.face ?? Math.atan2(eye[0] - m.x, eye[2] - m.z)
  const index = sc.cues.indexOf(cue)
  const previous = sc.cues[index - 1]
  // Speakers address the last other participant. Listeners keep watching
  // through a pause, instead of turning back to the nearest bystander.
  const partner =
    m.listen && speakers.includes(name)
      ? sc.cues.slice(0, index).findLast((c) => c.speaker !== name && cast[c.speaker])
      : null
  const target = facing(shot, m, cast[partner?.speaker ?? speakers[0]], face)
  const old = previous ? facing(shot, m, cast[previous.speaker.split('、')[0]], face) : target
  const age = t - (cue?.start ?? sc.start)
  const turn = old + (target - old) * smooth(age / 0.39)
  let lift = 0,
    beat = 0,
    anger = 0,
    ask = 0,
    laugh = 0,
    flinch = 0,
    reach = 0,
    point = 0,
    nod = 0,
    shake = 0,
    clap = 0,
    shiver = 0,
    side = 0
  // Include the tail of the last line and the intake of breath for the next.
  for (let i = Math.max(0, index - 3); i <= Math.min(index + 1, sc.cues.length - 1); i++) {
    const c = sc.cues[i]
    if (t < c.start - 0.23 || t > c.end + 0.54) continue
    const speaking = c.cast
      ? c.cast.includes(name)
      : c.speaker.split('、').includes(name) || c.speaker === '众人'
    const action = speaking
      ? c.direction + c.script
      : m.listen
        ? reaction(c, name)
        : (c.reactions.find((r) => r.reactor === name)?.description ?? '')
    const u = t - c.start,
      v = t - c.end
    const weight = windowAt(t, c.start - 0.2, c.end + 0.45, 0.34, 0.48)
    if (speaking) {
      const stress = pulse(u, 0.15, 0.37) + 0.52 * pulse(v, -0.12, 0.28)
      beat += stress * 0.74 - 0.42 * pulse(u, -0.08, 0.17)
      lift = Math.max(lift, weight)
      side += (c.l % 2 ? 1 : -1) * weight
    } else {
      flinch = Math.max(flinch, pulse(u, 0.35, 0.3) * (action ? 1 : 0.24))
    }
    if (/生气|[怒瞪吼！!]/.test(action)) anger = Math.max(anger, weight)
    if (/[?？疑惊愣]/.test(action)) ask = Math.max(ask, weight)
    if (/笑|乐呵/.test(action)) laugh = Math.max(laugh, weight)
    if (/指|点穴手|解穴手/.test(action)) point = Math.max(point, weight)
    if (/抢|拿|拽|扫地|推|掐/.test(action)) reach = Math.max(reach, weight)
    if (m.listen) {
      if (/拍手|鼓掌/.test(action)) clap = Math.max(clap, weight)
      if (/发抖|哆嗦/.test(action)) shiver = Math.max(shiver, weight)
      if (/摇头/.test(action)) shake += weight * Math.sin(u * 11)
      if (/点头/.test(action)) nod += weight * (0.5 - 0.5 * Math.cos(u * 10))
      if (/收起|攥紧|摇手|收骨头|伸手/.test(action)) reach = Math.max(reach, weight)
      if (!speaking && c.speaker !== '众人' && /[？?]/.test(c.script)) nod += 0.26 * pulse(v, 0.02, 0.37)
    }
  }
  const frozen = m.freeze,
    opening = sc.ep === 1 && sc.n === 1
  const smile = opening && name === '佟湘玉' ? windowAt(t, 110.18, 114.12, 0.87, 0.41) : laugh
  const signal = opening && name === '佟湘玉' ? windowAt(t, 113.72, 115, 0.56, 0.3) : 0
  const lean =
    opening && name === '邢育森'
      ? 0.24 * pulse(t, 94.66, 0.8) + 0.19 * pulse(t, 98.1, 0.7) - 0.14 * pulse(t, 111.7, 0.7)
      : 0
  const blink = m.sleepy ? 1 : eyeBeat(t, name, frozen)
  const glance = frozen ? 0 : Math.round(target * 1.44 + Math.sin(a * 0.68) * 0.68 - 3 * signal)
  const follow = m.listen && !m.walk && !m.freeze && !m.bed && !m.holdLoad
  const yaw = follow
    ? face + 0.34 * turn
    : (m.face ?? (frozen ? face : sc.ep === 1 && sc.n === 3 && m.walk ? 0 : face + 0.59 * turn))
  return {
    yaw,
    nod,
    shake,
    clap,
    shiver,
    turn,
    blink,
    glance,
    side: Math.max(-1, Math.min(1, side)),
    smile: Math.max(m.smile ?? 0, smile),
    signal,
    lean: lean + (m.lean ?? 0),
    ask,
    anger,
    flinch: Math.max(m.flinch ?? 0, flinch),
    lift,
    beat,
    phase,
    point: Number(m.point ?? point),
    reach: Number(m.reach ?? reach),
    look: frozen
      ? 0
      : 0.16 * turn +
        0.13 * (target - old) * smooth(age / 0.14) * (1 - smooth(age / 0.39)) +
        0.04 * Math.sin(a * 0.7) -
        signal * 0.36,
  }
}
