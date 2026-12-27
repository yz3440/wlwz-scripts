import { hallTables } from './blocking.js'
import { treads, upperWalls, upperY, guestTable, guestSeat, postXs } from './inn.js'
import { threshold } from './bedroom.js'
import * as T from './three.js'
import { add, group, box, cyl, ball, beam, glow, shadow, inscription, random, batch, pi } from './model.js'
const oak = 0x914c31,
  wood = 0x603025,
  dark = 0x37212a,
  red = 0x992e22,
  gold = 0xe6ae58,
  cream = 0xe1bd83,
  slate = 0x45546a
const plank = (p, ...args) => box(p, ...args, 'wood')
const pillar = (p, ...args) => box(p, ...args, 'post')
function floor(p, x, z, w, d, boards = false) {
  box(p, dark, x, -0.15, z, w, 0.26, d)
  const rows = Math.ceil(d / (boards ? 0.38 : 0.7)),
    cols = Math.ceil(w / (boards ? 3 : 1.12))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const c = new T.Color(boards ? oak : 0x85808a).multiplyScalar(0.74 + random() * 0.34)
      box(
        p,
        c,
        x - w / 2 + ((i + 0.5) * w) / cols,
        -0.051,
        z - d / 2 + ((j + 0.5) * d) / rows,
        w / cols - 0.012,
        0.1,
        d / rows - 0.012,
        boards ? 'wood' : 'stone',
      )
    }
}
function wall(p, x, z, w, angle = 0, h = 3.65) {
  const a = group(p, x, 0, z)
  a.rotation.y = angle
  box(a, 0xc5a075, 0, h / 2, 0, w, h, 0.16, 'stone')
  plank(a, wood, 0, 0.38, 0.07, w, 0.76, 0.1)
  for (const y of [0.13, 0.82, h - 0.24, h - 0.04])
    plank(a, y === 0.82 ? oak : dark, 0, y, 0.12, w, 0.13, 0.13)
  const n = Math.ceil(w / 2.6)
  for (let i = 0; i <= n; i++) pillar(a, wood, w * (i / n - 0.5), h / 2, 0.13, 0.17, h, 0.21)
  return a
}
function lattice(p, x, y, z, w, h) {
  box(p, 0xffbf70, x, y, z, w, h, 0.06, 'lit')
  const n = Math.ceil(w / 0.23)
  for (let i = 0; i <= n; i++)
    pillar(p, dark, x + w * (i / n - 0.5), y, z + 0.06, i % n ? 0.036 : 0.095, h, 0.08)
  for (const r of [-0.5, -0.35, -0.29, 0, 0.29, 0.35, 0.5])
    plank(p, wood, x, y + r * h, z + 0.08, w + 0.1, 0.055, 0.07)
}
function lantern(p, x, y, z, s = 1) {
  const a = group(p, x, y, z)
  a.scale.setScalar(s)
  cyl(a, wood, 0, 0.64, 0, 0.025, 0.64)
  ball(a, 0xf23718, 0, 0, 0, 0.76, 0.91, 0.76, 'lit')
  for (let j = -3; j <= 3; j++) {
    const r = 0.39 * Math.sqrt(1 - (j * 0.22) ** 2)
    cyl(a, j === 0 ? 0xff9c3b : 0xff5f20, 0, j * 0.1, 0, r, 0.082, r, 12, 'lit')
  }
  for (const sign of [-1, 1]) {
    cyl(a, dark, 0, 0.43 * sign, 0, 0.22, 0.105)
    cyl(a, gold, 0, 0.385 * sign, 0, 0.235, 0.035, 0.235, 10, 'lit')
  }
  cyl(a, red, 0, -0.72, 0, 0.076, 0.36, 0.035)
  ball(a, gold, 0, -0.53, 0, 0.13)
  glow(a, 0, 0, 0.23, 2.65)
}
function roof(p, x, y, z, w, d, slope) {
  const a = group(p, x, y, z)
  a.rotation.x = slope
  plank(a, dark, 0, -0.09, 0, w, 0.18, d)
  box(a, slate, 0, 0.025, 0, w, 0.07, d)
  for (let i = 0; i <= w / 0.22; i++) {
    const u = i * 0.22 - w / 2
    cyl(a, i % 3 ? 0x32445e : 0x394f67, u, 0.073, 0, 0.082, d + 0.14, 0.082, 8).rotation.x = pi / 2
    cyl(a, slate, u, 0.068, d / 2 + 0.082, 0.094, 0.04, 0.094, 8).rotation.x = pi / 2
    if (i % 2 === 0) plank(a, oak, u, -0.17, 0, 0.11, 0.13, d + 0.02)
  }
  for (let j = 0.35; j < d; j += 0.42) box(a, 0x273348, 0, 0.072, j - d / 2, w, 0.025, 0.028)
  return a
}
function jar(p, x, y, z, s = 1, wine = false) {
  const a = group(p, x, y, z)
  a.scale.setScalar(s)
  const c = wine ? 0x332736 : 0x376169
  cyl(a, c, 0, 0.2, 0, 0.14, 0.4, 0.26)
  cyl(a, c, 0, 0.46, 0, 0.26, 0.14, 0.13)
  cyl(a, wine ? red : gold, 0, 0.555, 0, 0.16, 0.08, 0.14)
  if (wine) {
    box(a, red, 0, 0.29, 0.236, 0.25, 0.25, 0.018).rotation.z = 0.785
    inscription(a, '酒', 0, 0.29, 0.25, 0.21, 0.21, '#30181b')
  }
}
function table(p, x, z, w = 1.35, d = 1.35, meal = false) {
  shadow(p, x, z, w * 1.75, d * 1.9)
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      pillar(p, wood, x + i * (w * 0.5 - 0.14), 0.39, z + j * (d * 0.5 - 0.14), 0.12, 0.78, 0.12)
  plank(p, dark, x, 0.7, z, w - 0.15, 0.18, d - 0.15)
  plank(p, oak, x, 0.84, z, w, 0.14, d)
  for (let i of [-1, 1]) {
    const bx = x + i * (w * 0.5 + 0.3)
    plank(p, oak, bx, 0.39, z, 0.35, 0.095, d - 0.15)
    for (const j of [-1, 1]) pillar(p, wood, bx, 0.18, z + j * (d * 0.5 - 0.24), 0.23, 0.36, 0.104)
  }
  if (meal) {
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3,
        xx = x + Math.cos(a) * 0.9,
        zz = z + Math.sin(a) * 0.49
      cyl(p, 0xe3dcbf, xx, 0.97, zz, 0.14, 0.11, 0.245)
      for (let j = 0; j < 6; j++)
        ball(
          p,
          [0x789544, 0xeaa53d, 0xb34e24][i % 3],
          xx + random() * 0.2 - 0.1,
          1.034,
          zz + random() * 0.18 - 0.09,
          0.16,
          0.11,
          0.15,
        )
    }
    jar(p, x, 0.91, z, 0.8)
  } else {
    jar(p, x, 0.91, z, 0.62)
    for (const j of [-1, 1]) cyl(p, cream, x + j * 0.26, 0.98, z + 0.17, 0.058, 0.14, 0.093)
  }
}
function bamboo(p, x, z, h) {
  jar(p, x, 0, z, 1.5)
  for (let i = 0; i < 5; i++) {
    const a = group(p, x, 0.53, z)
    a.rotation.z = random() * 0.68 - 0.34
    a.rotation.y = random() * 6
    const height = h * (0.6 + 0.4 * random())
    cyl(a, 0x707134, 0, height / 2, 0, 0.028, height)
    for (let j = 0; j < 8; j++) {
      const b = group(a, 0, height * (0.36 + random() * 0.64), 0)
      b.rotation.y = random() * 6
      ball(b, j % 2 ? 0x387353 : 0x609449, 0.2, 0.035, 0, 0.54, 0.09, 0.16).rotation.z = random() - 0.4
    }
  }
}
function facade(p, overhead) {
  // Right edge on JOYFULV's east-up plan, looking out across the lane.
  const f = group(p, 7, 0, 0.6)
  f.rotation.y = pi / 2
  for (const sign of [-1, 1]) {
    const side = group(f, 0, 0, 0)
    side.scale.x = sign
    wall(side, 4.18, 0, 4.8, 0, 5)
    lattice(side, 3.65, 1.87, 0.2, 2.02, 1.7)
    for (let i = 0; i < 15; i++) plank(side, 0x53414a, 3.99, 0.09 + i * 0.055, 0.21, 4, 0.045, 0.05)
    for (let u of [1.45, 2.18, 4.96]) {
      cyl(side, wood, u, 2.03, 0.42, 0.158, 4.06)
      cyl(side, slate, u, 0.18, 0.42, 0.255, 0.36)
      for (const y of [0.38, 3.04, 3.26]) cyl(side, gold, u, y, 0.42, 0.18, 0.052)
    }
    lattice(side, 1.215, 1.95, 0.13, 0.64, 1.61)
    plank(side, wood, 1.215, 0.56, 0.16, 0.7, 1.13, 0.14)
    plank(side, dark, 1.16, 0.68, 0.25, 0.47, 0.67, 0.025)
    box(side, 0x281c21, 1.83, 1.92, 0.48, 0.54, 2.48, 0.14)
    for (const u of [1.575, 2.085]) box(side, gold, u, 1.92, 0.565, 0.018, 2.48, 0.024)
    for (const y of [0.7, 3.15]) box(side, gold, 1.83, y, 0.563, 0.52, 0.022, 0.025)
    beam(side, wood, [2.18, 2.75, 0.44], [2.18, 3.59, 1.29], 0.14)
    lantern(side, 2.55, 2.91, 1.01, 0.94)
    lantern(side, 2.55, 1.92, 1.01, 0.72)
    lantern(side, 5.13, 2.57, 1, 0.78)
    bamboo(side, 3.39, 0.86, 1.72)
    jar(side, 2.94, 0, 1.03, 1.48, true)
    jar(side, 3.82, 0, 1.34, 1.08, true)
    inscription(
      f,
      sign === 1 ? '生意兴隆通四海' : '财源茂盛达三江',
      1.83 * sign,
      1.94,
      0.572,
      0.361,
      2.25,
      '#ffe0a2',
      true,
    )
  }
  plank(f, wood, 0, 3.23, 0.14, 5.12, 0.85, 0.55)
  plank(f, dark, 0, 3.34, 0.49, 3.36, 0.96, 0.18)
  for (const i of [-1, 1]) {
    plank(f, gold, 0, 3.34 + i * 0.428, 0.593, 3.25, 0.032, 0.02)
    pillar(f, gold, i * 1.59, 3.34, 0.593, 0.031, 0.86, 0.02)
  }
  inscription(f, '栈客福同', 0, 3.345, 0.61, 2.94, 0.72)
  for (let i = 0; i < 3; i++)
    box(f, 0x91838a, 0, 0.055 + i * 0.07, 0.83 - i * 0.26, 3.04 - i * 0.26, 0.11, 1.69 - i * 0.52, 'stone')
  const eaves = group(overhead, 7, 0, 0.6)
  eaves.rotation.y = pi / 2
  roof(eaves, 0, 4.28, 0.58, 13.3, 2.75, 0.27)
  roof(eaves, 0, 5.56, -1.2, 13.7, 3.7, 0.38)
}
function hall(p, overhead, connected) {
  floor(p, 0, 0, 14, 12)
  const left = wall(p, -7, 0, 12, pi / 2, 5)
  for (let i of [-4, 2.6, 4.6]) lattice(left, i, 1.94, 0.21, 1.55, 1.8)
  const rear = wall(p, 0, 6, 14, pi, 5)
  for (let i = -5; i <= 5; i += 2.5) lattice(rear, i, 2, 0.22, 2.04, 2.16)
  for (const [x, w] of [
    [-4.18, 5.64],
    [2.11, 3.42],
    [6.2, 1.6],
  ])
    wall(p, x, -6, w, 0, connected ? 3.22 : 3.65)
  for (const x of [-0.48, 4.61]) {
    plank(p, dark, x, 3.13, -6, 1.82, 0.96, 0.18)
    for (let i = -3; i <= 3; i++)
      pillar(p, 0x275461, x + i * 0.225, 2.36, -5.86, 0.216, 0.79 + Math.cos(i) * 0.16, 0.055)
  }
  // Stair rises north, turns east at the wine jars and meets the gallery.
  if (connected) stairwell(p)
  else
    for (let i = 0; i < 16; i++) {
      const a = i < 8,
        x = a ? -1.03 - i * 0.29 : -3.31,
        z = a ? -2.31 : -2.31 - (i - 8) * 0.37
      plank(p, oak, x, 0.11 + i * 0.21, z, a ? 0.34 : 1.16, 0.18, a ? 1.12 : 0.41)
      if (i % 2 === 0)
        pillar(p, wood, x + (a ? 0 : 0.53), 0.57 + i * 0.21, z + (a ? 0.53 : 0), 0.095, 0.92, 0.095)
    }
  plank(p, oak, -3.31, 1.6, -2.31, 1.18, 0.17, 1.15)
  if (!connected)
    for (let i of [-1, 1]) {
      beam(p, wood, [-0.91, 0.98, -2.31 + i * 0.54], [-3.3, 2.68, -2.31 + i * 0.54], 0.115)
      beam(p, wood, [-3.31 + i * 0.54, 2.54, -2.3], [-3.31 + i * 0.54, 4.26, -5.22], 0.115)
      beam(p, dark, [-0.91, 0, -2.31 + i * 0.45], [-3.3, 1.57, -2.31 + i * 0.45], 0.21)
      beam(p, dark, [-3.31 + i * 0.45, 1.57, -2.3], [-3.31 + i * 0.45, 3.19, -5.22], 0.21)
    }
  for (const x of postXs) {
    pillar(p, wood, x, 2.54, -4.83, 0.24, 5.08, 0.24)
    lantern(p, x, 2.62, -4.38, 0.73)
  }
  plank(p, wood, -1.2, 3.27, -5.6, 11.6, 0.18, connected ? 1.38 : 1.14)
  for (let i = 0; i < 7; i++) jar(p, -3.75 + i * 0.53, 0, -1.29, i % 2 ? 1.2 : 1.65, true)
  hallTables.forEach(([x, z, w, d], i) => table(p, x, z, w, d, i === 0))
  const bar = group(p, -5.18, 0, 0.98)
  bar.rotation.y = pi / 2
  plank(bar, wood, 0, 0.51, 0, 3.56, 1.02, 1.12)
  plank(bar, oak, 0, 1.06, 0, 3.73, 0.12, 1.34)
  for (let i = -2; i <= 2; i++) plank(bar, dark, i * 0.68, 0.53, 0.57, 0.56, 0.76, 0.06)
  for (const h of [0.37, 1.17, 1.97]) {
    plank(bar, dark, 0, h, -1.42, 4.36, 0.105, 0.54)
    for (let j = -3; j <= 3; j++) jar(bar, j * 0.58, h + 0.055, -1.42, 0.8 + random() * 0.41, j % 2 === 0)
  }
  for (let i = 0; i < 4; i++) plank(bar, cream, 0.74, 1.14 + i * 0.052, 0, 0.56, 0.05, 0.43)
  jar(bar, -1.28, 1.12, 0.12, 1.04)
  for (let i = -4; i <= 4; i++) {
    plank(overhead, dark, i * 1.52, 4.71, 0, 0.19, 0.26, 12)
    if (i % 3 === 0) lantern(overhead, i * 1.52, 3.57, 1, 0.89)
  }
  bamboo(p, 5.68, -1.77, 1.92)
}

function bed(p, x, z) {
  plank(p, wood, x, 0.24, z, 2.25, 0.48, 3.04)
  box(p, 0xa23832, x, 0.52, z, 2.19, 0.14, 2.93)
  ball(p, cream, x, 0.69, z - 1.1, 1.36, 0.26, 0.55)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      if (x > 12 && i < 0 && j > 0) continue // open camera side of the canopy
      pillar(p, wood, x + i * 1.04, 1.43, z + j * 1.46, 0.095, 2.86, 0.095)
      pillar(p, red, x + i * 0.86, 1.56, z + j * 1.43, 0.34, 2.23, 0.11)
    }
  plank(p, red, x, 2.72, z, 2.26, 0.28, 3.09)
}
function upper(p) {
  floor(p, -3.25, -13, 7.5, 14, true)
  wall(p, -7, -13, 14, pi / 2)
  wall(p, 0.5, -13, 14, -pi / 2)
  for (let z of [-20, -16, -10, -8.5, -6]) {
    if (z === -20) wall(p, -3.25, z, 7.5)
    else {
      wall(p, -5.44, z, 3.12)
      wall(p, -1, z, 3)
    }
  }
  for (let z of [-18, -13, -7.25]) {
    bed(p, -5.61, z)
    if (z === -7.25) table(p, -3.14, z, 0.92, 0.72)
    else table(p, -1.13, z - 1.39, 1.08, 0.96)
    if (z !== -7.25) bamboo(p, -0.62, z + 1, 1.35)
    lantern(p, -1.16, 2.51, z - 1.65, 0.75)
    const w = group(p, 0.31, 0, z)
    w.rotation.y = -pi / 2
    lattice(w, 0, 1.88, 0, 1.87, 1.74)
  }
}
function back(p) {
  floor(p, -3.25, -13, 7.5, 14)
  for (let z of [-13, -20]) {
    wall(p, -6.33, z, 1.34)
    const w = wall(p, -1.82, z, 4.64)
    lattice(w, 0, 1.98, 0.21, 2.64, 1.7)
  }
  wall(p, -7, -13, 14, pi / 2)
  for (let [z, d] of [
    [-7.46, 2.92],
    [-12.63, 4.36],
    [-18.13, 3.74],
  ])
    wall(p, 0.5, z, d, -pi / 2)
  bed(p, -5.56, -18.21)
  bed(p, -0.87, -17.98)
  table(p, -3.18, -15.32)
  // Kitchen
  box(p, 0x76615a, -5.99, 0.44, -9.45, 1.76, 0.88, 4.21, 'stone')
  for (let z of [-10.48, -8.45]) {
    cyl(p, 0x252331, -5.97, 0.98, z, 0.38, 0.23, 0.73)
    glow(p, -5.07, 0.36, z, 1.23)
    box(p, 0xf44b18, -5.088, 0.37, z, 0.02, 0.3, 0.61, 'lit')
  }
  table(p, -2.38, -11.97, 2.75, 0.89)
  for (let i = 0; i < 5; i++) jar(p, -4 + i * 0.53, 0, -6.56, 1.23, i % 2 === 1)
  lantern(p, -4.29, 2.71, -11.72)
  // Courtyard, passage, opposite shop and dormitory
  floor(p, 6.26, -13, 11.46, 14)
  wall(p, 6.27, -20, 11.5)
  wall(p, 12, -15.58, 8.84, -pi / 2)
  wall(p, 12, -7.62, 4, -pi / 2)
  for (let x of [1.88, 5.03]) wall(p, x, -13.31, 2.19, 0, 1.05)
  for (let z of [-13.32, -5.84]) wall(p, 15.79, z, 7.53)
  floor(p, 15.8, -9.6, 7.6, 7.43)
  wall(p, 19.6, -9.6, 7.4, -pi / 2)
  table(p, 14.4, -7.53)
  bed(p, 17.81, -11.14)
  // Women's room. Lattice, scrolls and a medicine chest around the canopy bed.
  lattice(p, 14.3, 1.85, -13.15, 2.63, 1.91)
  for (const x of [15.97, 16.49]) {
    box(p, 0xd8b383, x, 1.73, -13.09, 0.41, 1.96, 0.038)
    for (const y of [0.74, 2.72]) plank(p, dark, x, y, -13.066, 0.53, 0.052, 0.049)
    for (let k = 0; k < 6; k++)
      beam(p, 0x516234, [x - 0.14, 1 + k * 0.18, -13.055], [x + 0.12, 1.24 + k * 0.18, -13.055], 0.027)
  }
  plank(p, wood, 14.83, 0.53, -12.76, 2.82, 1.06, 0.7)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      plank(p, oak, 13.84 + 0.66 * i, 0.22 + 0.31 * j, -12.39, 0.61, 0.28, 0.069)
      ball(p, gold, 13.84 + 0.66 * i, 0.22 + 0.31 * j, -12.32, 0.074)
    }
  lantern(p, 18.94, 2.46, -8.66, 0.68)
  for (let i = 0; i < 4; i++) {
    const a = group(p, 10 + i * 0.48, 0, -16 - (i % 2))
    cyl(a, 0xce9e56, 0, 0.64, 0, 0.57, 1.28, 0.36)
    cyl(a, wood, 0, 0.63, 0, 0.49, 0.09)
  }
  const well = group(p, 2.98, 0, -10.6)
  cyl(well, 0x465569, 0, 0.43, 0, 0.73, 0.86)
  cyl(well, 0x968375, 0, 0.86, 0, 0.83, 0.13)
  cyl(well, 0x1c3442, 0, 0.932, 0, 0.6, 0.025)
  for (const x of [-0.76, 0.76]) pillar(well, wood, x, 1.45, 0, 0.12, 2.9, 0.13)
  for (const j of [-1, 1]) roof(well, 0, 2.97, j * 0.46, 2.28, 1.13, j * 0.45)
  for (let j of [0, 1, 2]) cyl(p, j === 1 ? 0x7a6661 : 0xa69583, 6.26, 0.18 + j * 0.35, -10.52, 0.7, 0.34)
  pillar(p, wood, 6.67, 1.25, -10.62, 0.087, 0.51, 0.1)
  cyl(p, wood, 4.46, 0.21, -8.46, 0.43, 0.42, 0.52)
  cyl(p, 0x5a9aab, 4.46, 0.416, -8.46, 0.479, 0.03)
  for (const y of [0.09, 0.36]) cyl(p, dark, 4.46, y, -8.46, 0.47 + y * 0.17, 0.036)
  for (let i = 0; i < 10; i++) pillar(p, oak, 3.15 + i * 0.35, 0.51, -6.5, 0.17, 1.02, 0.13)
  plank(p, wood, 4.76, 0.71, -6.51, 3.49, 0.11, 0.1)
  for (let x of [1.61, 4.21, 7.7, 10.41]) bamboo(p, x, -12.55, 2.64)
  plank(p, wood, 7.23, 2.53, -12.18, 7.82, 0.06, 0.07)
  for (let i = 0; i < 6; i++)
    box(p, [0xc87875, cream, 0x88aeae][i % 3], 4.5 + i * 1.12, 1.92, -12.18, 0.93, 1.19, 0.06).rotation.z =
      0.04 * Math.sin(i)
}
function stairwell(p) {
  for (const { x, y, z, flight } of treads) {
    plank(p, oak, x, y - 0.1, z, flight ? 1.32 : 0.34, 0.2, flight ? 0.41 : 1.32)
    plank(p, wood, x, y - 0.12, z, flight ? 1.33 : 0.35, 0.045, flight ? 0.42 : 1.33)
  }
  function rail(a, b, count) {
    for (let i = 0; i <= count; i++) {
      const [x, y, z] = a.map((v, k) => v + ((b[k] - v) * i) / count)
      const corner = !i || i === count
      const w = corner ? 0.135 : 0.058
      pillar(p, wood, x, y + 0.41, z, w, corner ? 1.06 : 0.91, w)
      if (corner) plank(p, oak, x, y + 0.96, z, 0.18, 0.08, 0.18)
    }
    beam(p, oak, [a[0], a[1] + 0.89, a[2]], [b[0], b[1] + 0.89, b[2]], 0.1)
  }
  rail([-0.9, 0.12, -1.72], [-3.9, 1.68, -1.72], 9)
  rail([-3.9, 1.68, -1.72], [-3.9, 3.36, -4.93], 9)
  rail([-0.9, 0.12, -2.9], [-2.71, 1.46, -2.9], 6)
  rail([-2.71, 1.46, -2.9], [-2.71, 3.36, -4.93], 6)
  rail([-7, upperY, -4.93], [-3.9, upperY, -4.93], 10)
  rail([-2.71, upperY, -4.93], [4.5, upperY, -4.93], 22)
}

function guestFloor(p) {
  floor(p, -3.25, -13, 7.5, 14, true)
  for (const [x, z, w, d] of upperWalls) wall(p, x, z, Math.max(w, d), w < d ? pi / 2 : 0)
  // View from the staircase. A small table and flowers flank the open landing.
  for (const z of [-6.18, -10.16]) {
    for (const x of [-4.19, -2.43]) pillar(p, dark, x, 1.42, z, 0.14, 2.84, 0.25)
    plank(p, wood, -3.31, 2.96, z, 1.88, 0.43, 0.22)
  }
  for (const [x, z] of [
    [-4.61, -5.73],
    [-5.97, -14.69],
    [-0.95, -14.65],
  ]) {
    cyl(p, wood, x, 0.53, z, 0.14, 1.06, 0.22)
    cyl(p, oak, x, 1.07, z, 0.34, 0.08)
    cyl(p, 0x305691, x, 1.28, z, 0.21, 0.35, 0.16)
    for (let i = 0; i < 9; i++) {
      const q = [x + 0.24 * Math.cos(i * 2), 1.63 + 0.19 * Math.sin(i * 3), z + 0.24 * Math.sin(i * 2)]
      beam(p, 0x4c742e, [x, 1.35, z], q, 0.021)
      ball(p, i % 3 ? 0x598543 : 0xdf6a83, ...q, 0.23, 0.13, 0.19)
    }
  }
  // Tong's quarters beside the landing. Leave the east passage unobstructed.
  plank(p, wood, -5.62, 0.28, -7.22, 2.08, 0.56, 1.36)
  box(p, red, -5.62, 0.62, -7.22, 2, 0.14, 1.26, 'cloth')
  ball(p, cream, -6.33, 0.77, -7.24, 0.46, 0.23, 0.82)
  table(p, -2.02, -7.85, 0.99, 0.72)
  plank(p, oak, -6.49, 0.65, -8.07, 0.7, 1.3, 0.42)
  // Guest room. Rosy quilt on the window platform, separate low tea table,
  // folding screen, vessel shelves and hanging scrolls.
  const [x, z, w, d] = guestSeat
  plank(p, wood, x, 0.27, z, w, 0.54, d)
  box(p, 0xb45753, x, 0.57, z, w - 0.15, 0.1, d - 0.1, 'cloth')
  ball(p, 0xa71f4a, x + 0.91, 0.72, z, 1.42, 0.24, 0.93, 'cloth')
  ball(p, cream, x + 1.76, 0.73, z, 0.52, 0.21, 0.76)
  for (const dx of [-1.47, 0, 1.47]) lattice(p, x + dx, 1.9, -16.37, 1.44, 2.05)
  table(p, ...guestTable)
  for (let j = 0; j < 3; j++) {
    const pane = group(p, -6.35, 0, -13.57 + j * 0.66)
    pane.rotation.y = pi / 2 + (j % 2 ? -0.26 : 0.26)
    plank(pane, wood, 0, 1, 0, 0.69, 2, 0.08)
    box(pane, 0xb58d50, 0, 1.49, 0.06, 0.58, 0.8, 0.02, 'cloth')
    plank(p, oak, 0.09, 0.47 + 0.71 * j, -12.91, 0.51, 0.09, 2.22)
    for (let i = 0; i < 3; i++)
      cyl(p, (i + j) % 2 ? cream : 0x31577d, 0.08, 0.72 + 0.71 * j, -12.22 - i * 0.7, 0.17, 0.39, 0.1)
    box(p, cream, -5.94 + j * 0.56, 1.67, -10.33, 0.39, 1.52, 0.036, 'cloth')
  }
  lantern(p, -1.12, 2.54, -15.78, 0.69)
  lantern(p, -5.92, 2.54, -15.78, 0.69)
  bed(p, -5.61, -18.38)
}

// Add after batching the walls. Each leaf rotates about its own jamb so an
// arbitrary seek reproduces the door state without replaying earlier scenes.
function upstairsDoor(p, z) {
  const hinges = [-1, 1].map((s) => {
    const leaf = group(p, -3.31 + 0.84 * s, 0, z)
    plank(leaf, wood, 0, 1.3, -0.415, 0.12, 2.6, 0.83)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) pillar(leaf, oak, 0.075 * side, 1.77, -0.14 - i * 0.14, 0.06, 1.44, 0.046)
      for (const y of [0.14, 1.03, 2.48]) plank(leaf, oak, 0.072 * side, y, -0.42, 0.064, 0.09, 0.82)
      ball(leaf, gold, 0.091 * side, 1.18, -0.68, 0.086)
    }
    batch(leaf)
    return (u) => {
      leaf.rotation.y = s * (((1 - u) * pi) / 2 - u * 0.09)
    }
  })
  return (u = 1) => hinges.forEach((rotate) => rotate(u))
}

export function buildSet(scene, connected = false) {
  const base = group(scene),
    front = group(scene),
    up = group(scene, 0, upperY, 0),
    tiles = group(scene),
    street = group(scene)
  const overhead = group(scene)
  hall(base, overhead, connected)
  back(base)
  facade(front, overhead)
  if (connected) guestFloor(up)
  else upper(up)
  floor(street, 10, 1, 6, 14)
  floor(street, 16.45, 0.64, 6.93, 12.95, true)
  const shop = wall(street, 13, 0.64, 12.95, -pi / 2, 5.36)
  for (let x of [-4, -1.42, 1.42, 4]) {
    lattice(shop, x, 2, 0.21, 2, 1.8)
    lantern(shop, x, 3.19, 0.78)
  }
  floor(street, 3.56, 7.49, 21.18, 3)
  const end = group(street, 10, 0, -5.91)
  for (const sign of [-1, 1]) wall(end, sign * 1.72, 0, 1.58)
  plank(end, wood, 0, 3.32, 0, 5.01, 0.48, 0.28)
  for (let i of [-1, 1]) {
    lantern(end, i * 1.62, 2.62, 0.58)
    bamboo(end, i * 1.61, 0.46, 1.49)
  }
  for (const j of [-1, 1]) roof(tiles, 0, 5.68, j * 3.77, 14.64, 6.35, j * 0.28)
  floor(group(tiles, 0, 6.5, 0), 0, 0, 14.5, 1.68, true)
  for (let i = 0; i < 66; i++) {
    const x = random() * 64 - 32,
      z = -23 - random() * 9
    cyl(tiles, 0x263954, x, 1, z, 3, random() * 9 + 7, 0, 6)
    if (i % 3 === 0) roof(tiles, x, 3, z + 5, 6, 4, 0.38)
  }
  ball(tiles, 0xffefc6, 5, 10.36, -19, 3.15, 3.15, 3.15, 'lit')
  glow(tiles, 5, 10.36, -17, 11, 0xffdb9a, 0.29)
  wall(street, 19.85, 0.64, 12.95, -pi / 2)
  wall(street, 16.45, 7.04, 6.93, pi)
  for (const z of [-3.55, 3.97]) {
    table(street, 15.18, z)
    table(street, 18.12, z)
    lantern(street, 16.56, 2.62, z)
  }
  for (let p of [base, front, up, tiles, street, overhead]) batch(p)
  const guestDoor = connected && upstairsDoor(up, -10.16)
  if (connected) upstairsDoor(up, -6.18)()
  // Keep the hinges outside the static room batch so the two leaves can turn.
  const { x, z, width } = threshold
  plank(base, dark, x, 2.64, z, 0.28, 0.19, width + 0.39)
  box(base, cream, x, 3.16, z, 0.16, 0.88, width)
  const doors = [-1, 1].map((side) => {
    const hinge = group(base, x, 0, z - (side * width) / 2)
    const leaf = group(hinge, 0, 0, (side * width) / 4)
    plank(leaf, red, 0, 1.29, 0, 0.07, 2.51, width / 2 - 0.02)
    for (const edge of [-1, 1]) {
      pillar(leaf, wood, 0, 1.29, edge * 0.34, 0.11, 2.51, 0.078)
      ball(leaf, gold, edge * 0.077, 1.17, side * 0.22, 0.088)
    }
    for (const y of [0.14, 1, 1.41, 2.43]) plank(leaf, wood, 0, y, 0, 0.116, 0.105, 0.76)
    for (const dz of [-0.18, 0, 0.18]) plank(leaf, oak, 0, 1.91, dz, 0.085, 0.93, 0.034)
    batch(hinge)
    return (openness) => {
      hinge.rotation.y = (side * openness * pi) / 2
    }
  })
  const sun = add(scene, new T.DirectionalLight(0xffd79d, 2.1), 6, 9, 4)
  const sky = add(scene, new T.HemisphereLight(0xffe8d2, 0xd6a1a0, 1.61))
  add(scene, new T.DirectionalLight(0x8cb9ff, 1.12), -4, 6, -7)
  const fill = add(scene, new T.PointLight(0xff9c46, 12, 7), 9.29, 2.38, 1.38)
  add(scene, new T.PointLight(0xffa14e, 24, 10), 0.4, 3, 0.5)
  add(scene, new T.PointLight(0xffba65, 13, 8), -3.4, 3, -9)
  add(scene, new T.PointLight(0xffac64, 14, 7), -3.35, 5.56, -12.68)
  add(scene, new T.PointLight(0xffbe79, 13, 8), 16.12, 2.45, -9.98)
  return (sc, view, openness = 1, guestOpen = 1) => {
    for (const rotate of doors) rotate(openness)
    if (guestDoor) guestDoor(guestOpen)
    const plan = view === 'plan',
      upstairs =
        !plan &&
        (view === 'upper' ||
          (connected
            ? ['客房', '大堂', '佟寝', '平谷飞龙影视基地'].includes(sc.place)
            : [21, 22, 23, 34].includes(sc.n)))
    const roofShot = !plan && view !== 'upper' && sc.place === '屋顶'
    const day = plan || view === 'upper' || sc.time !== '夜'
    const dream = sc.time === '黑背景'
    const interlude =
      view === 'stage' && (sc.place === '过场' || dream || sc.n === 28 || (sc.ep === 2 && sc.n === 10))
    base.visible = !interlude
    up.visible = upstairs && !interlude
    tiles.visible = roofShot
    front.visible =
      (!upstairs || (connected && view === 'stage' && ['大堂', '平谷飞龙影视基地'].includes(sc.place))) &&
      !roofShot &&
      !interlude
    overhead.visible = view === 'stage' && front.visible && !connected
    street.visible = !roofShot && !interlude
    sun.intensity = day ? 2.12 : 0.72
    sky.intensity = day ? 1.62 : 0.89
    sky.color.set(day ? 0xfff0d6 : 0xa4b7ff)
    fill.intensity = day ? 3 : 12
    scene.background.set(
      dream && interlude
        ? 0x070a1e
        : interlude
          ? 0xfff2d7
          : plan || view === 'upper'
            ? 0x171e26
            : day
              ? 0xacbcc4
              : 0x152139,
    )
    scene.fog.density = plan || view === 'upper' ? 0 : day ? 0.021 : 0.041
  }
}
