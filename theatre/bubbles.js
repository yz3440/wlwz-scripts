// All coordinates are in the subtitle canvas's native pixel grid. Text and
// tails share it, independent of CSS scaling and the WebGL drawing buffer.
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
export const captionModes = ['window', 'cinema', 'bubble', 'off']
export const captionNames = ['对话框', '电影字幕', '气泡', '关']
export function captionPreference(search, storage) {
  let value = new URLSearchParams(search).get('cc')
  if (!captionModes.includes(value)) {
    try {
      value = storage().getItem('tongfu:cc')
    } catch {
      /* private browsing */
    }
  }
  return Math.max(0, captionModes.indexOf(value))
}

export function voicesFor(cue, speakers) {
  if (!cue || /^(旁白|画外音|解说|字幕)$/.test(cue.speaker) || /画外音|内心独白/.test(cue.direction))
    return []
  return [...new Set(cue.speaker === '众人' ? speakers : cue.speaker.split('、'))]
}

export function grid(aspect) {
  const width = Math.max(180, Math.round(240 * aspect))
  return { width, height: Math.round(width / aspect) }
}

function dimensions(cue, width) {
  const chars = Array.from(cue.text.trim())
  const columns = Math.max(1, Math.min(16, Math.floor((width - 35) / 12)))
  const count = Math.ceil(chars.length / Math.max(1, Math.ceil(chars.length / columns)))
  const lines = []
  for (let i = 0; i < chars.length; i += count)
    lines.push(
      chars
        .slice(i, i + count)
        .join('')
        .trim(),
    )
  const label = Array.from(cue.speaker).length > columns ? '合声' : cue.speaker
  const w = 18 + Math.max(count, Array.from(label).length + 1, 3) * 12
  return { w, h: 27 + 15 * lines.length, label, lines }
}

const inside = (p, x, y, w, h, r) => p.x + r > x && p.x - r < x + w && p.y + r > y && p.y - r < y + h

// A single card for a shared utterance. Explicit names each get a tail. A
// crowd has one representative tail per section, so a chorus stays legible.
export function balloon(cue, heads, width, height, previous, props = []) {
  const box = dimensions(cue, width)
  const { w, h } = box
  const speakers = heads.filter((p) => p.active && p.clear).sort((a, b) => a.x - b.x)
  const voices =
    speakers.length > 4
      ? [0, 1, 2, 3].map((i) => speakers[Math.round(((speakers.length - 1) * i) / 3)])
      : speakers
  const maxX = width - w - 7,
    maxY = height - h - 7
  if (!voices.length)
    return { ...box, x: Math.round((width - w) / 2), y: maxY - 9, tails: [], side: 'caption' }
  const mid = (voices[0].x + voices.at(-1).x) / 2
  const above = Math.min(...voices.map((p) => p.y - p.r * 1.65))
  const below = Math.max(...voices.map((p) => p.y + p.r * 1.12))
  let best = Infinity,
    chosen
  function consider(x, y, side) {
    x = Math.round(clamp(x, 6, maxX))
    y = Math.round(clamp(y, 6, maxY))
    let cost = side === 'top' ? 0 : side === 'bottom' ? 11 : 20
    if (previous && previous.side !== side) cost += 28
    if (props.some((p) => inside(p, x, y, w, h, p.r))) cost += 1200
    cost += Math.abs(x + w / 2 - mid) * 0.12
    for (const p of heads) {
      if (inside(p, x - 3, y - 3, w + 6, h + 6, p.r * 1.15)) cost += p.active ? 100000 : 800
    }
    const tails = voices.map((p, i) => {
      const horizontal = side === 'left' || side === 'right'
      const a = horizontal
        ? x + (side === 'left' ? w : 0)
        : clamp(p.x, x + 10 + i * 7, x + w - 10 - (voices.length - 1 - i) * 7)
      const b = horizontal ? clamp(p.y, y + 19, y + h - 9) : y + (side === 'top' ? h : 0)
      const dx = p.x - a,
        dy = p.y - b,
        length = Math.hypot(dx, dy) || 1
      const stop = p.r * (dy > 0 ? 1.32 : 0.98) + 1
      const gap = length - stop
      if (gap < 5) cost += (5 - gap) * 160
      cost += length / voices.length
      for (const q of heads) {
        if (p === q) continue
        const f = clamp(((q.x - a) * dx + (q.y - b) * dy) / (length * length), 0, 1)
        if (Math.hypot(q.x - a - f * dx, q.y - b - f * dy) < q.r + 2) cost += 130
      }
      return { a, b, x: p.x - (stop * dx) / length, y: p.y - (stop * dy) / length, horizontal, name: p.name }
    })
    if (cost < best) {
      best = cost
      chosen = { ...box, x, y, side, tails }
    }
  }
  for (const dx of [0, -w * 0.32, w * 0.32]) {
    consider(mid - w / 2 + dx, above - h - 10, 'top')
    consider(mid - w / 2 + dx, below + 11, 'bottom')
  }
  if (voices.length === 1) {
    const p = voices[0]
    consider(p.x - p.r - w - 14, p.y - h * 0.65, 'left')
    consider(p.x + p.r + 14, p.y - h * 0.65, 'right')
  }
  return chosen
}

const ink = '#291c2a',
  gold = '#e5a94b',
  paper = '#fff3cf'
// Integer runs give a hard one-pixel outline even on a slanting tail.
function tail(c, t, edge) {
  const { a, b, x, y, horizontal } = t
  const n = Math.ceil(Math.hypot(x - a, y - b)) || 1
  c.fillStyle = edge ? ink : paper
  for (let j = 0; j <= n; j++) {
    const u = j / n,
      spread = Math.round(5 * (1 - u))
    const rx = (horizontal ? 0 : spread) + edge,
      ry = (horizontal ? spread : 0) + edge
    c.fillRect(Math.round(a + u * (x - a)) - rx, Math.round(b + u * (y - b)) - ry, 2 * rx + 1, 2 * ry + 1)
  }
}

function panel(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x + 3, y, w - 6, h)
  c.fillRect(x + 1, y + 1, w - 2, h - 2)
  c.fillRect(x, y + 3, w, h - 6)
}

export function paintBubble(canvas, plan, width, height) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const c = canvas.getContext('2d')
  const { x, y, w, h, lines, label, tails } = plan
  c.clearRect(0, 0, width, height)
  c.font = '12px "Fusion Pixel", "PingFang SC", sans-serif'
  c.textBaseline = 'top'
  c.imageSmoothingEnabled = false
  panel(c, x + 2, y + 3, w, h, '#100d22a6')
  panel(c, x, y, w, h, ink)
  panel(c, x + 2, y + 2, w - 4, h - 4, gold)
  for (const t of tails) tail(c, t, 1)
  panel(c, x + 3, y + 3, w - 6, h - 6, paper)
  for (const t of tails) tail(c, t, 0)
  const nameWidth = Math.ceil(c.measureText(label).width)
  panel(c, x + 5, y + 4, nameWidth + 13, 15, '#703333')
  c.fillStyle = '#ffd176'
  c.fillRect(x + 8, y + 11, 5, 1)
  c.fillRect(x + 10, y + 9, 1, 5)
  c.fillRect(x + 9, y + 10, 3, 3)
  c.fillStyle = '#fff6d2'
  c.fillText(label, x + 15, y + 5)
  c.fillStyle = ink
  for (const [i, line] of lines.entries())
    c.fillText(line, x + Math.round((w - c.measureText(line).width) / 2), y + 22 + 15 * i)
}
