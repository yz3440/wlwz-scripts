import { gallery, hall } from './hall.js'
import { clamp, smooth as ease } from './animation.js'
import { second } from './stage2.js'
import { stageCompany } from './company.js'
// World Y is up. Positions use (x,z) on the east-up plan. All blocking is
// sampled at absolute episode time, so a seek can reconstruct any shot.
const tong = '佟湘玉',
  xing = '邢育森',
  guo = '郭芙蓉',
  qing = '小青',
  bai = '白展堂',
  li = '李大嘴',
  lu = '吕秀才',
  bei = '莫小贝'
const staff = [tong, bai, bei, lu, li]
const lerp = (a, b, f) => a + (b - a) * clamp(f)
export function block(sc, t) {
  if (sc.ep > 2) return stageCompany(sc, t)
  if (sc.ep === 2) return second(sc, t)
  const { n, place, start, cues } = sc,
    elapsed = t - start
  const cue = cues.findLast((c) => c.start <= t) ?? cues[0]
  const talking = cue && t >= cue.start && t < cue.end
  const speakers = cue?.speaker === '众人' ? staff : (cue?.speaker.split('、') ?? [])
  const l = cue?.l ?? 0,
    cast = {}
  let eye = [0.35, 2.73, 5.62],
    aim = [0.39, 1.15, -0.37],
    fov = 42,
    abacus,
    impact,
    cut
  function put(name, x, z, opts = {}, y = 0) {
    cast[name] = { x, z, y, ...opts }
  }
  for (const [name, track] of Object.entries(hall[n] ?? {})) cast[name] = track(t)
  if (place === '门口' || place === '街头') {
    const street = n === 30
    const run = n === 3 && t > 175.66
    const slide = n === 1 ? ease((elapsed - 4) / 3) : 1
    const a = street ? guo : xing,
      b = street ? bai : tong
    put(a, 8.97 + 0.15 * slide, 1.4 + 0.25 * slide + (run ? Math.min(6.35, (t - 175.66) * 2.72) : 0), {
      walk: run || (slide > 0 && slide < 1),
      point: n === 3 && l === 14,
      freeze: street && t > 1615.65,
    })
    put(b, 8.72, 0.0 - 0.13 * slide, { reach: n === 3 && l < 12, point: street && t > 1614 && t < 1617 })
    if (n === 1) {
      const pull = ease((t - 93.75) / 0.8) - ease((t - 95.36) / 0.7)
      const leave = ease((t - 97.37) / 0.88) - ease((t - 98.72) / 1.13)
      const hold = ease((t - 99.05) / 1.3)
      cast[a].z += 0.43 * leave - 0.26 * pull - 0.22 * hold
      cast[b].z += 0.34 * leave + 0.17 * pull + 0.19 * hold
      cast[b].x += 0.25 * ease((t - 93.8) / 1.4)
      cast[b].reach = Math.max(pull, leave)
      cast[a].walk = false
      put(bai, 7.29, 0.72, {}, 0.24)
    }
    if (run) {
      cast[a].x += 0.91 * ease((t - 175.66) / 1.12)
      cast[a].walk = t < 178
      cast[a].face = 1.12 * (1 - ease((t - 175.66) / 0.38))
    }
    if (n === 3 && l < 12) abacus = [9.08, 1.01, 0.18]
    eye = [12.76, 1.67, 1.08]
    aim = [7.68, 1.82, 0.61]
    fov = 50
    if (n !== 1 || elapsed > 7) {
      if (n === 1) cut = start + 7
      eye = [12.54, 1.65, 1.04]
      aim = [8.85, 1.27, 0.69]
      fov = 38
      if (n === 3) {
        const pan = ease((t - 174.12) / 1.2) - ease((t - 176.62) / 1.4)
        aim[2] += 0.97 * pan
        fov += 9 * pan
      }
    }
  } else if (place === '屋顶') {
    put(guo, -0.84, 0, { crouch: n === 26 }, 6.5)
    put(n === 26 ? tong : qing, 0.84, 0.07, {}, 6.5)
    eye = [0.28, 7.98, 4.74]
    aim = [0, 7.61, 0]
    fov = 39
  } else if ([21, 22, 23, 34].includes(n)) {
    const z = n === 34 ? -7.32 : n === 22 ? -9.25 : -13
    const list = n === 34 ? [li, tong, bai, lu] : n === 22 ? [bai, tong] : [guo, n === 21 ? tong : bai]
    list.forEach((name, i) =>
      put(
        name,
        -3.16 + (i - (list.length - 1) / 2) * (n === 23 ? 1.29 : 1.04),
        z + 0.15,
        { hit: n === 23 && name === bai && l === 13 },
        3.36,
      ),
    )
    eye = [-3.08, 5.31, z + 2.82]
    aim = [-3.14, 4.48, z + 0.25]
    fov = 55
    if (n === 22 || n === 34) {
      eye = [-0.02, n === 34 ? 5.73 : 5.31, z]
      aim = [-3.2, 4.49, z]
      list.forEach((name, i) =>
        put(
          name,
          n === 22 ? -3.17 : i === 0 || i === 3 ? -1.95 : -3.97,
          n === 22 ? z + (i - 0.5) * 1.02 : -7.25 + [-0.79, -0.51, 0.51, 0.79][i],
          {},
          3.36,
        ),
      )
    }
  } else if (place === '厨房') {
    put(guo, -4.1, -9.98, { crouch: l > 12 && l < 27 })
    put(li, -2.49, -9.61, { crouch: l > 12 && l < 27 })
    eye = [-0.26, 1.91, -7.09]
    aim = [-3.73, 1.03, -9.94]
    fov = 43
  } else if (place === '后院') {
    const wash = n === 36
    put(guo, 4.21, -9, { crouch: wash, reach: wash })
    put(tong, 5.79, -9)
    if (!wash) [bai, bei, lu, li].forEach((name, i) => put(name, 3.19 + i * 1.23, -9.99))
    eye = [4.94, wash ? 2.05 : 2.54, -6.16]
    aim = [4.88, 1.04, -9.46]
    fov = wash ? 48 : 52
  } else if (n === 2) {
    const path = [
      [-3.72, 1.27],
      [-2.31, 1.68],
      [-0.81, 1.8],
      [0.89, 1.8],
      [2.67, 1.63],
    ]
    ;[lu, bei, li, bai, tong].forEach((name, i) =>
      put(name, ...path[i], { reach: Math.abs(elapsed / 1.21 - i) < 0.7 }),
    )
    const beat = Math.min(3.999, elapsed / 1.21),
      i = Math.floor(beat),
      u = beat - i
    abacus = [lerp(path[i][0], path[i + 1][0], u), 1 + 0.25 * Math.sin(u * Math.PI), path[i][1] + 0.28]
    eye = [abacus[0] * 0.74, 1.77, 4.81]
    aim = [abacus[0], 1.21, 1.64]
    fov = 46
  } else {
    const lineup = [31, 35].includes(n) ? [li, bai, guo, tong, lu] : [li, tong, bai, bei, lu]
    const slots = [
      [-2.06, 0.37],
      [-1.25, -0.81],
      [0.18, -0.89],
      [1.61, -0.91],
      [3.24, 0.09],
    ]
    if (!hall[n]) lineup.forEach((name, i) => put(name, ...slots[i]))
    if (n === 31) put(bei, 2.65, 1.53)
    if (n === 27 || n === 29) {
      put(li, -2.06, 0.37)
      put(tong, 1.61, -0.91)
      put(lu, 3.24, 0.09)
    }
    if ((n === 4 && t > 228) || (n === 6 && l < 3))
      for (const name of [li, bai, bei, lu]) cast[name].crouch = true
    if (n === 20) {
      cast[guo].point = l === 4
      cast[bai].hit = l === 23 || l === 29
      const follow = ease((t - 560) / 6.3)
      eye = [0.35 + 4.93 * follow, 2.53, 5.58 - 0.75 * follow]
      aim = [0.24 + 4.98 * follow, 1.14, 0.32]
      fov = 48
      if (t >= 565 && l < 42 && speakers.includes(guo)) {
        cut = cue.id
        eye = [11.41, 1.69, 0.52]
        aim = [7.77, 1.13, 0.61]
        fov = 43
      }
    }
    if (n === 24) {
      fov = 50
      aim = [0.41, 1.1, 0.05]
    }
    if (n === 24 && elapsed < 7) {
      for (const [name, wait] of [
        [bai, 0],
        [guo, 1.42],
      ]) {
        if (elapsed < wait) {
          cast[name] = gallery(t)
          continue
        }
        const step = Math.min(15, ((elapsed - wait) * 15) / 4.72)
        const exit = name === bai ? ease((elapsed - 4.32) / 1.53) : 0
        put(
          name,
          -3.31 + Math.max(0, step - 7) * 0.29 + 1.56 * exit,
          -2.31 - Math.max(0, 7 - step) * 0.37,
          {
            walk: name === bai ? exit < 1 : step < 15,
            stride: step * Math.PI + exit * 3 * Math.PI,
            face: Math.PI * 0.5 * ease((step - 6) / 2),
          },
          (15 - Math.max(0, step)) * 0.21 + 0.18 * (1 - exit),
        )
      }
      cut = start
      eye = [0.24, 2.66, 1.81]
      aim = [-2.36, 1.56 + Math.max(0, 3 - elapsed) * 0.71, -2.67]
      fov = 49
    }
    if (n === 25) {
      fov = 51
      cast[qing].point = l >= 23 && l < 51
      cast[tong].hit = l === 24
      cast[lu].point = l === 19
      cast[bai].point = l >= 28 && l < 54
      if (t >= 1042.76 && l < 28) {
        cut = 1042.76
        const rush = ease((t - 1043) / 2.78),
          back = clamp((t - 1045.91) / 2.63)
        const fly = 1 - (1 - back) ** 2
        put(
          li,
          -2.06 + 3.19 * rush - 3.19 * fly,
          1.64 - 0.94 * (1 - rush + back) ** 6,
          {
            walk: rush > 0 && rush < 1,
            stride: 6 * Math.PI * rush,
            face: Math.PI / 2,
            recoil: Math.sin(Math.PI * back),
            crouch: ease((back - 0.84) / 0.16),
            hit: back > 0.94,
          },
          3.8 * back * (1 - back),
        )
        cast[qing].point = ease((t - 1045.57) / 0.32) - ease((t - 1046.12) / 0.6)
        eye = [0.5, 2.22, 5.41]
        aim = [0.28, 1.32, 1.12]
        fov = 52
      } else if (l >= 28) {
        cut = 1056
        aim = [0.32, 1.15, 0.56]
        fov = 54
      }
    }
    if (n === 33) {
      cast[lu].reach = l < 16
      cast[guo].reach = l >= 10 && l < 16
      cast[guo].crouch = ease((t - 2047.68) / 0.6)
      if (l < 16) {
        eye = [-2.63, 2.19, 3.61]
        aim = [-5.11, 1.17, 0.89]
        fov = 44
        if (t < 2034.94) abacus = [-5.01, 1.19, 1.24]
        else {
          cut = 2034.94
          const follow = ease((t - 2034.94) / 4.27)
          eye = [-3.38 + 6.9 * follow, 2.24, 5.22]
          aim = [-3.69 + 7.12 * follow, 1.27, 1.41]
          fov = 53
        }
      } else {
        cut = 2039.32
        eye = [5.16, 1.91, 4.52]
        aim = [5.26, 1.06, 0.63]
        fov = 45
      }
    }
    if (n === 35) {
      put(guo, -2.04, 0.22, { crouch: l >= 16 && l <= 35 })
      put(tong, 3.01, 0.25, { crouch: l >= 16 && l <= 35 })
      put(bai, -1.24, -0.98)
      put(lu, 0.25, -0.94)
      put(li, 1.63, -0.96)
    }
    if (n === 28) {
      put(bai, -0.5 + (ease((elapsed % 4) / 1.7) - ease(((elapsed % 4) - 3.15) / 0.85)) * 0.34, 1.67, {
        point: ease(((elapsed % 4) - 1.27) / 0.48) - ease(((elapsed % 4) - 2.62) / 0.52),
        walk: elapsed % 4 < 1.46,
        face: Math.PI / 2,
      })
      impact = (elapsed % 4) - 1.76
      put(guo, 0.84, 1.67, {
        freeze: elapsed % 4 > 1.76,
        hit: elapsed % 4 > 1.48 && elapsed % 4 < 1.76,
        crouch: elapsed % 4 < 0.83,
      })
      for (const name of [tong, li, lu, bei]) delete cast[name]
      eye = [0, 1.8, 5.42]
      aim = [0.24, 1.03, 1.67]
    }
    const strike = { 24: 898.48, 27: 1356.68 }[n]
    if (strike && t > strike - 3) {
      put(guo, 1.24, 1.84, { freeze: t > strike + 0.64 })
      put(bai, -0.43 + ease((t - strike - 0.08) / 0.56) * 0.65, 1.8, {
        point: ease((t - strike - 0.24) / 0.38) - ease((t - strike - 1) / 0.48),
        face: Math.PI / 2,
      })
      impact = t - strike - 0.64
      cut = strike - 3
      eye = [0.59, 1.61, 5.02]
      if (n === 24) fov = 52
      aim = [0.52, 1.02, 1.71]
    }
    if (n === 29) {
      cast[guo].freeze = t < 1503.7
      impact = t - 1503.64
      if (t >= 1501 && t < 1505) {
        cut = 1501
        eye = [2.18, 1.68, 5.29]
        aim = [2.2, 1.09, 1.71]
      }
    }
    if (n === 31)
      put(guo, Math.sin(clamp((t - 1698.76) / 43.68) * 43.68 * 1.3) * 1.17 + 0.5, 1.66, {
        walk: true,
        face: 1.52 * Math.tanh(4 * Math.cos(t * 1.3)),
        reach: true,
      })
  }
  return { cast, cut, eye, aim, fov, abacus, cue, speakers, talking, impact }
}
