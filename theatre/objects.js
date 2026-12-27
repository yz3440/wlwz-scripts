import { group, box, cyl, ball, beam, glow, batch, pi } from './model.js'
import { Vector3 } from './three.js'
import { planFor } from './company.js'

const wood = 0x6a3524,
  dark = 0x392426,
  ivory = 0xffe7ac,
  brass = 0xd89f4d,
  red = 0xab3533,
  iron = 0x858896
function boards(p, w, h, d) {
  box(p, wood, 0, h, 0, w, 0.1, d, 'wood')
  for (const s of [-1, 1])
    for (const j of [-1, 1])
      box(p, dark, s * (w / 2 - 0.12), h / 2, j * (d / 2 - 0.08), 0.09, h, 0.09, 'post')
}
function hoop(p, x, y, z, r, c) {
  const point = (a) => [x + r * Math.cos((a * pi) / 6), y + r * Math.sin((a * pi) / 6), z]
  for (let i = 0; i < 12; i++) beam(p, c, point(i), point(i + 1), r * 0.19)
}
function plaque(p) {
  box(p, ivory, 0, 0, 0, 0.65, 0.51, 0.016)
  for (const s of [-1, 1]) box(p, dark, 0, s * 0.26, 0, 0.73, 0.035, 0.03)
  for (let i = 0; i < 7; i++) box(p, wood, 0.23 - 0.076 * i, 0.03, 0.012, 0.024, 0.2 + 0.051 * (i % 3), 0.006)
  box(p, red, -0.21, -0.16, 0.012, 0.073, 0.064, 0.009)
}
const build = {
  pail(p) {
    cyl(p, wood, 0, -0.16, 0, 0.2, 0.29, 0.15)
    cyl(p, iron, 0, -0.05, 0, 0.205, 0.03)
    hoop(p, 0, -0.02, 0, 0.19, dark)
  },
  studio(p) {
    box(p, 0x23837b, 0, 1.65, 0, 6.8, 3.31, 0.06)
    for (const s of [-1, 1]) {
      box(p, iron, s * 1.65, 1.29, 0.35, 0.035, 2.58, 0.04)
      box(p, dark, s * 1.65, 2.32, 0.36, 0.69, 0.55, 0.33)
      box(p, ivory, s * 1.65, 2.32, 0.54, 0.59, 0.47, 0.046, 'lit')
      glow(p, s * 1.65, 2.32, 0.63, 0.83, 0xffdd9b, 0.71)
      box(p, iron, s * 1.65, 2.64, 0.42, 0.82, 0.039, 0.42).rotation.x = -0.38
      for (let j = -1; j <= 1; j++) box(p, ivory, s * 0.52, 1.8 + j * 0.31, 0.042, 0.042, 0.15, 0.015)
    }
    beam(p, dark, [-1.7, 2.84, 0.7], [0.48, 2.36, 0.72], 0.042)
    ball(p, iron, 0.44, 2.28, 0.75, 0.17, 0.39, 0.18).rotation.z = -0.68
  },
  broom(p) {
    cyl(p, wood, 0, -0.23, 0, 0.022, 1.48)
    for (let i = -4; i <= 4; i++)
      beam(p, i % 2 ? 0xab712e : 0xd0a353, [i * 0.01, -0.87, 0], [i * 0.046, -1.19, 0], 0.058)
    box(p, red, 0, -0.94, 0, 0.16, 0.044, 0.08)
  },
  towel: (p) => box(p, 0x83ada5, 0, -0.11, 0, 0.35, 0.26, 0.04, 'cloth'),
  pin(p) {
    cyl(p, brass, 0, 0.07, 0, 0.012, 0.31)
    ball(p, red, 0, 0.24, 0, 0.084)
  },
  board: plaque,
  doll(p) {
    ball(p, brass, 0, 0.15, 0, 0.13)
    cyl(p, wood, 0, 0, 0, 0.062, 0.2)
    box(p, brass, 0, 0.03, 0, 0.31, 0.05, 0.06)
  },
  pot(p) {
    cyl(p, dark, 0, 0.02, 0, 0.28, 0.22, 0.2)
    cyl(p, iron, 0, 0.13, 0, 0.293, 0.032)
    cyl(p, wood, 0, 0.17, 0, 0.057, 0.07)
  },
  lantern(p) {
    ball(p, red, 0, -0.11, 0, 0.38, 0.48, 0.38)
    for (const s of [-1, 1]) cyl(p, brass, 0, -0.11 + 0.22 * s, 0, 0.13, 0.04)
    glow(p, 0, -0.1, 0, 0.54, 0xe34c16, 0.35)
  },
  flute(p) {
    box(p, brass, 0, 0.04, 0, 0.75, 0.04, 0.04)
    for (let i = -2; i <= 2; i++) ball(p, dark, 0.073 * i, 0.046, 0.022, 0.022)
  },
  bun: (p) => ball(p, ivory, 0, 0.06, 0, 0.18, 0.16, 0.18),
  buns(p) {
    cyl(p, wood, 0, 0, 0, 0.29, 0.07)
    for (let i = -1; i <= 1; i++) ball(p, ivory, i * 0.156, 0.085, 0, 0.148, 0.13, 0.17)
  },
  game(p) {
    box(p, brass, 0, 0, 0, 0.76, 0.07, 0.76)
    for (let i = -4; i <= 4; i++) {
      box(p, dark, 0, 0.036, i * 0.08, 0.66, 0.004, 0.006)
      box(p, dark, i * 0.08, 0.036, 0, 0.006, 0.004, 0.66)
      ball(p, i % 2 ? ivory : dark, i * 0.08, 0.05, (i % 3) * 0.08, 0.06, 0.035, 0.06)
    }
  },
  roller: (p) => cyl(p, wood, 0, 0.11, 0, 0.042, 0.53),
  camera(p) {
    for (const s of [-1, 1]) {
      beam(p, dark, [s * 0.44, 0, 0], [0, 1.22, 0], 0.06)
      ball(p, iron, s * 0.15, 1.71, 0, 0.34, 0.34, 0.12)
    }
    box(p, dark, 0, 1.36, 0, 0.65, 0.34, 0.29)
    box(p, iron, 0, 1.36, 0.23, 0.24, 0.24, 0.22)
  },
  slate(p) {
    box(p, dark, 0, 0.12, 0, 0.4, 0.29, 0.036)
    for (let i = -2; i <= 2; i++)
      box(p, ivory, 0.076 * i, 0.24, 0.021, 0.031, 0.053, 0.019).rotation.z = -0.53
  },
  note(p) {
    box(p, 0xf6aca2, 0, 0, 0, 0.32, 0.17, 0.01)
    for (const s of [-1, 1]) {
      box(p, red, 0, 0.058, s * 0.007, 0.28, 0.017, 0.004)
      ball(p, red, 0.079, 0, s * 0.011, 0.084, 0.084, 0.01)
    }
  },
  phone: (p) => box(p, dark, 0, 0.062, 0, 0.064, 0.18, 0.036),
  flash: (p) => glow(p, 0, 0, 0, 3.8, 0xfffccf, 0.98),
  soda(p) {
    cyl(p, red, 0, 0.026, 0, 0.053, 0.21)
    cyl(p, ivory, 0, 0.033, 0, 0.055, 0.034)
  },
  coin: (p) => hoop(p, 0, 0, 0, 0.042, brass),
  clapper(p) {
    for (const s of [-1, 1]) box(p, wood, 0, 0.1, s * 0.033, 0.074, 0.29, 0.025).rotation.x = s * 0.11
  },
  brush: (p) => cyl(p, dark, 0, 0.04, 0, 0.017, 0.33),
  trunk(p) {
    box(p, 0x4c3024, 0, 0, 0, 0.88, 0.48, 0.51, 'wood')
    box(p, 0x351e22, 0, 0.21, 0, 0.92, 0.104, 0.54, 'wood')
    for (const s of [-1, 1]) {
      box(p, brass, s * 0.29, 0.01, 0, 0.037, 0.53, 0.545)
      for (const j of [-1, 1]) beam(p, ivory, [s * 0.28, 0.26, j * 0.24], [s * 0.26, 0.39, 0], 0.025)
      box(p, dark, s * 0.427, 0, 0, 0.043, 0.48, 0.534)
      box(p, brass, 0, 0.09, s * 0.272, 0.088, 0.145, 0.034)
    }
    beam(p, ivory, [-0.26, 0.39, 0], [0.26, 0.39, 0], 0.029)
  },
  satchel(p) {
    box(p, 0x9f2439, 0, 0, 0, 0.43, 0.47, 0.18, 'cloth')
    box(p, red, 0, 0.14, 0.087, 0.47, 0.19, 0.043, 'cloth')
    box(p, brass, 0, 0.042, 0.121, 0.06, 0.071, 0.018)
    for (const s of [-1, 1]) beam(p, ivory, [s * 0.2, 0.22, 0], [0, 0.45, 0], 0.026)
  },
  dice(p) {
    for (const i of [-1, 0, 1]) {
      box(p, ivory, 0.17 * i, 0, 0, 0.135, 0.135, 0.135)
      for (const s of [-1, 1])
        for (const j of [-1, 1]) {
          ball(p, dark, 0.17 * i + 0.033 * s, 0.069, j * 0.033, 0.024, 0.01, 0.024)
          ball(p, red, 0.17 * i + 0.033 * s, j * 0.033, 0.069, 0.024, 0.024, 0.01)
        }
    }
  },
  tiles(p) {
    for (let i = -6; i <= 6; i++) {
      box(p, ivory, i * 0.107, 0, 0, 0.102, 0.11, 0.15)
      box(p, 0x337353, i * 0.107, 0.061, 0, 0.102, 0.021, 0.15)
      box(p, i % 3 ? dark : red, i * 0.107, 0, 0.078, 0.043, 0.055, 0.01)
    }
  },
  cup(p) {
    cyl(p, wood, 0, 0.14, 0, 0.144, 0.28, 0.112)
    cyl(p, brass, 0, 0.04, 0, 0.151, 0.025)
  },
  bowl(p) {
    cyl(p, 0x577b95, 0, 0, 0, 0.093, 0.129, 0.192)
    cyl(p, ivory, 0, 0.067, 0, 0.171, 0.009)
  },
  bones(p) {
    for (let i = 0; i < 5; i++)
      ball(p, i % 2 ? red : ivory, 0.07 * Math.sin(i * 2), 0, 0.11 * Math.cos(i), 0.068, 0.05, 0.081)
  },
  book(p) {
    box(p, 0x1c3767, 0, 0, 0, 0.42, 0.066, 0.33)
    box(p, ivory, 0, 0.004, 0, 0.431, 0.043, 0.33)
    box(p, ivory, 0.123, 0.035, 0, 0.063, 0.011, 0.26)
  },
  desk: (p) => boards(p, 1.97, 0.86, 0.82),
  bench: (p) => boards(p, 3.58, 0.44, 0.51),
  sack(p) {
    ball(p, 0xc0976d, 0, 0.44, 0, 0.77, 0.97, 0.54, 'cloth')
    cyl(p, wood, 0, 0.93, 0, 0.079, 0.11, 0.146)
  },
  vat(p) {
    cyl(p, 0x603b2d, 0, 0.48, 0, 0.51, 0.97, 0.57)
    for (const y of [0.08, 0.88]) cyl(p, dark, 0, y, 0, 0.58, 0.058)
  },
  rack(p) {
    boards(p, 1.22, 0.43, 0.5)
    for (let i = 0; i < 3; i++) {
      cyl(p, wood, i * 0.4 - 0.4, 0.98, 0, 0.022, 1.95)
      cyl(p, brass, i * 0.4 - 0.4, 1.98, 0, 0.069, 0.37, 0.14)
    }
  },
  scroll: plaque,
  drawing(p) {
    box(p, ivory, 0, 0, 0, 1.41, 0.73, 0.015)
    for (const s of [-1, 1]) {
      hoop(p, 0.3 * s, 0.12, 0.016, 0.107, dark)
      beam(p, dark, [s * 0.3, 0.01, 0.015], [s * 0.36, -0.17, 0.015], 0.017)
      for (const j of [-1, 1]) {
        beam(p, dark, [s * 0.36, -0.17, 0.015], [s * 0.36 + 0.11 * j, -0.27, 0.015], 0.017)
        beam(p, dark, [s * 0.31, -0.07, 0.015], [s * 0.31 + 0.19 * j, 0.035, 0.015], 0.017)
      }
    }
  },
  apple: (p) => ball(p, red, 0, 0, 0, 0.127, 0.12, 0.13),
  ring: (p) => hoop(p, 0, 0, 0, 0.075, brass),
  cuffs(p) {
    for (const s of [-1, 1]) hoop(p, s * 0.16, 0, 0, 0.094, iron)
    beam(p, iron, [-0.08, 0, 0], [0.08, 0, 0], 0.027)
  },
  mirror(p) {
    ball(p, iron, 0, 0.17, 0, 0.32, 0.36, 0.035)
    cyl(p, wood, 0, -0.08, 0, 0.032, 0.25)
  },
  sword(p) {
    box(p, iron, 0, 0.51, 0, 0.081, 1, 0.036)
    box(p, brass, 0, 0.02, 0, 0.27, 0.06, 0.071)
    cyl(p, wood, 0, -0.11, 0, 0.04, 0.23)
  },
  broken(p) {
    build.sword(p)
    p.scale.y = 0.35
  },
  fan(p) {
    for (let i = -5; i <= 5; i++) {
      const rib = group(p)
      rib.rotation.z = i * 0.21
      box(rib, ivory, 0, 0.33, 0, 0.098, 0.25, 0.014)
      box(rib, wood, 0, 0.23, 0.014, 0.014, 0.46, 0.011)
    }
  },
  cranes(p) {
    cyl(p, wood, 0, 0, 0, 0.39, 0.064, 0.41)
    for (let j = 0; j < 7; j++)
      for (const s of [-1, 1]) {
        const wing = box(
          p,
          j % 2 ? red : 0x275187,
          Math.sin(j * 2) * 0.22 + s * 0.058,
          0.104,
          Math.cos(j * 3) * 0.205,
          0.16,
          0.023,
          0.117,
        )
        wing.rotation.z = s * 0.79
      }
  },
  lamp(p) {
    cyl(p, dark, 0, 0.16, 0, 0.11, 0.36, 0.052)
    ball(p, 0xffac3e, 0, 0.43, 0, 0.07, 0.18, 0.07, 'lit')
    glow(p, 0, 0.42, 0, 0.83, 0xff8e12, 0.57)
  },
  torch(p) {
    cyl(p, wood, 0, 0.31, 0, 0.047, 0.62)
    ball(p, 0xffb443, 0, 0.72, 0, 0.17, 0.41, 0.15, 'lit')
    glow(p, 0, 0.74, 0, 1.4, 0xff9413, 0.72)
  },
  smoke(p) {
    for (let j = 0; j < 9; j++)
      glow(p, 0.39 * Math.cos(j * 4), j * 0.25, 0.28 * Math.sin(j), 1.33, 0xb1bdc1, 0.22)
  },
  rose(p) {
    ball(p, red, 0.15, 0, 0, 0.129, 0.136, 0.12)
    beam(p, 0x52754d, [-0.11, 0, 0], [0.15, 0, 0], 0.022)
  },
  darts(p) {
    for (let i = -2; i <= 2; i++) beam(p, iron, [i * 0.12, 0, 0], [i * 0.12 + 0.06, 0.1, 0.36], 0.039)
  },
}

// Allocate one mesh per simultaneously displayed instance, before PSX materials
// are installed. Every transform is written on each seek, including rotations.
export function propDepartment(root, scenes) {
  const pool = new Map()
  for (const sc of scenes) {
    const counts = {}
    for (const { kind } of planFor(sc).items) {
      const index = counts[kind] ?? 0
      counts[kind] = index + 1
      const id = kind + index
      if (pool.has(id)) continue
      const p = group(root)
      build[kind](p)
      if (kind === 'pot') p.scale.setScalar(0.73)
      if (kind === 'note') p.scale.setScalar(1.3)
      batch(p)
      pool.set(id, p)
    }
  }
  return ({ props, cast }, t, people) => {
    for (const p of pool.values()) p.visible = false
    const counts = {}
    for (const { kind, position, yaw, tilt, grip, socket } of props.items) {
      const index = counts[kind] ?? 0
      counts[kind] = index + 1
      const p = pool.get(kind + index)
      p.visible = true
      p.position.set(...position)
      p.rotation.set(0, yaw, tilt)
      if (socket) {
        const [name, key] = socket,
          actor = people.get(name)
        const palm = (i) => actor.hands[i].localToWorld(new Vector3(0, -0.06, 0))
        const both = key === 'both'
        const anchor = both ? palm(0).lerp(palm(1), 0.5) : palm(key)
        p.position.copy(root.worldToLocal(anchor))
        p.rotation.y = actor.root.rotation.y
        p.rotation.z =
          kind === 'broom' ? 0.3 * Math.sin(t * 3.7) : kind === 'cup' ? (cast[name].pour ?? 0) * 1.6 : 0
        if (kind === 'broom') p.position.y = 1.16 * Math.cos(p.rotation.z)
      }
      if (grip && cast[grip].holdLoad) {
        const [left, right] = people
          .get(grip)
          .hands.map((hand) => hand.localToWorld(new Vector3(0, -0.054, 0)))
        const u = cast[grip].holdLoad
        const rope = left.clone().lerp(right, 0.5)
        rope.y -= 0.39
        p.position.lerp(rope, u)
        const axis = right.sub(left)
        const heading = Math.atan2(-axis.z, axis.x)
        p.rotation.y += u * Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw))
      }
    }
  }
}
