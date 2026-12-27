import { arc, carry, ramp } from './animation.js'
import { group, box, ball, cyl, beam, glow, pi, batch } from './model.js'

// Props stay in world coordinates. The hand-held lantern follows the carrier.
export function secondProps(root) {
  const pieces = {}
  function make(name, x, y, z) {
    return (pieces[name] = group(root, x, y, z))
  }
  const wood = 0x643521,
    brass = 0xf6b449
  const quilt = make('quilt', 17.57, 0.88, -10.57)
  ball(quilt, 0xb79865, 0, 0, 0, 1.53, 0.54, 1.65, 'cloth')
  for (const x of [-0.38, -0.18, 0, 0.18, 0.38])
    beam(quilt, 0xa25d42, [x, 0.24 - 0.24 * x * x, -0.29], [x, 0.24 - 0.24 * x * x, 0.3], 0.024)
  const basin = make('basin', 17.37, 0.17, -8.63)
  cyl(basin, wood, 0, 0, 0, 0.33, 0.31, 0.4)
  cyl(basin, 0x67a0a4, 0, 0.16, 0, 0.36, 0.02)
  for (let j = 0; j < 2; j++) cyl(basin, brass, 0, 0.1 - j * 0.19, 0, 0.39 - 0.039 * j, 0.021)
  const letter = make('letter', 17.35, 0.99, -8.79)
  box(letter, 0xffebc0, 0, 0, 0, 0.51, 0.01, 0.34)
  for (let j = 0; j < 6; j++)
    box(letter, 0x423022, 0.17 - 0.067 * j, 0.009, 0, 0.022, 0.01, 0.15 + (j % 3) * 0.04)
  beam(letter, wood, [0.1, 0, 0.08], [0.2, 0.31, 0], 0.016)
  const seeds = make('seeds', 14.4, 0.92, -8.01)
  cyl(seeds, 0xc2ceb5, 0, 0.036, 0, 0.12, 0.084, 0.2)
  for (let i = 0; i < 19; i++)
    ball(
      seeds,
      0x38242a,
      0.12 * Math.sin(i * 2),
      0.081 + (i % 4) * 0.01,
      0.11 * Math.cos(i * 3),
      0.043,
      0.016,
      0.072,
    )
  const blade = make('blade', 0, 0, 0)
  box(blade, 0xcad1e4, 0, 0.47, 0, 0.073, 0.86, 0.024)
  box(blade, brass, 0, 0, 0, 0.23, 0.046, 0.053)
  cyl(blade, wood, 0, -0.124, 0, 0.033, 0.24)
  const stretcher = make('stretcher', 0, 0, 0)
  box(stretcher, 0xd9c6a4, 0, 0, 0, 1.94, 0.043, 0.61, 'cloth')
  for (const s of [-1, 1]) beam(stretcher, wood, [-1.31, 0, s * 0.32], [1.31, 0, s * 0.32], 0.06)
  const lamp = make('lantern', 0, 0, 0)
  beam(lamp, wood, [0, 0.2, 0], [0, 0.5, 0], 0.023)
  ball(lamp, 0xff9226, 0, 0, 0, 0.33, 0.47, 0.33, 'lit')
  for (const s of [-1, 1]) cyl(lamp, wood, 0, s * 0.19, 0, 0.125, 0.057)
  glow(lamp, 0, 0, 0, 1.34, 0xff932e, 0.49)
  const pile = make('sacks', 0, 0, 0.43)
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 0.54
    ball(pile, 0xb79956, x, 0.29, 0, 0.71, 0.61, 0.66, 'cloth')
    cyl(pile, wood, x, 0.58, 0, 0.056, 0.14, 0.12)
  }
  for (const [name, x, z] of [
    ['seat', 17.4, -9.26],
    ['stool', -0.98, 1.48],
  ]) {
    const seat = make(name, x, 0, z)
    box(seat, wood, 0, 0.41, 0, 0.53, 0.093, 0.49, 'wood')
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(seat, wood, a * 0.19, 0.2, b * 0.17, 0.064, 0.4, 0.064)
  }
  const bundle = make('bundle', -0.66, 0.96, 0.65)
  ball(bundle, 0x465e79, 0, 0.14, 0, 0.7, 0.41, 0.49, 'cloth')
  for (const s of [-1, 1]) beam(bundle, 0x28374b, [0, 0.31, 0], [0.12 * s, 0.44, 0], 0.09)
  for (const obj of Object.values(pieces)) batch(obj)
  return ({ props = {}, cast }, t) => {
    for (const [key, obj] of Object.entries(pieces)) obj.visible = !!props[key]
    if (props.basin) {
      basin.position.set(...carry(cast.莫小贝, [0, 0.76, 0.46], [17.37, 0.17, -8.63], ramp(t, 797.4, 0.91)))
    }
    if (props.letter) {
      letter.position.set(...carry(cast.莫小贝, [0, 0.84, 0.43], [17.35, 0.99, -8.79], ramp(t, 1872, 1.16)))
    }
    if (props.lantern) {
      const p = cast.白展堂
      lamp.position.set(p.x + 0.32, 0.72 + 0.064 * Math.sin(t * 5), p.z + 0.47)
      lamp.rotation.z = 0.15 * Math.cos(t * 4)
    }
    if (props.stretcher) stretcher.position.set(...(t < 631 ? [7.22, 0.97, -8.61] : [15.2, 0.36, -7.71]))
    if (props.blade) {
      const { position, u: f } = arc(t, 1748.2, 1749.43, [0.43, 1.13, 2.05], [-0.49, 0.04, 2.05], 1.0225)
      blade.position.set(...position)
      blade.rotation.z = 0.65 + (2.5 * pi - 0.65) * f
    }
    if (props.stool) {
      const stool = pieces.stool
      const { position, u } = arc(t, 2271, 2275.3, [-1.47, 0.93, 1.89], [-0.69, 0.93, 1.89], 0.69)
      stool.position.set(...position)
      stool.rotation.z = -u * pi
    }
  }
}
