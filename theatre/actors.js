import { mix, stairPose } from './animation.js'
import * as T from './three.js'
import { add, group, ball, box, cyl, beam, shadow, batch, pi, cloth } from './model.js'
const ink = 0x211d24,
  hair = 0x1a161b,
  skin = 0x96634c,
  ivory = 0xe5d2ae,
  gold = 0xe2b76b
const costumes = {
  姬无命: [0x323644, 0xacc1cd, 0x27313e, 1.064, 1.09, 'band'],
  窦先生: [0xad9075, 0x714334, 0x51372e, 1.02, 1.12, 'scholar'],
  张青: [0xdd9929, 0xf6cd65, 0x252939, 1, 1, 'band'],
  黑衣人: [0x141625, 0x383644, 0x121021, 1.04, 1.08, 'band'],
  白衣人: [0xf2e8dd, 0x37222f, 0x575648, 1.06, 1, 'long'],
  家丁: [0x8f6d47, 0x342023, 0x302221, 1, 1, 'rag'],
  葛掌柜: [0x845431, 0xdb9f72, 0x35241b, 1, 1.09, 'cap'],
  郑公子: [0x5b8299, 0x384859, 0x343859, 1, 1.02, 'scholar'],
  曹先生: [0x785863, 0xce9a64, 0x481823, 0.99, 1.09, 'cap'],
  丫环甲: [0x758d75, 0x8e3d52, 0xdf8b95, 0.96, 0.92, 'pin'],
  画外音: [0x645969, 0x433a39, 0x383237, 1, 1, 'rag'],
  朱先生: [0x694a3a, 0x342522, 0x342522, 1.02, 1.1, 'scholar'],
  大嘴娘: [0x264278, 0xae7653, 0x4c3026, 0.94, 1.03, 'cap'],
  慕容嫣: [0xc975ac, 0xeeafd4, 0xb85b96, 0.98, 0.92, 'tail'],
  展红绫: [0x264f73, 0x152e4c, 0x8b3642, 1, 0.95, 'long'],
  米铺伙计: [0x705640, 0xd8aa79, 0x563c2d, 1, 1.07, 'band'],
  杨蕙兰: [0x8f2643, 0xe9989c, 0x502131, 1.01, 0.96, 'tail'],
  蕙兰父: [0x245367, 0x25363e, 0x412f27, 1.03, 1.12, 'scholar'],
  上官云顿: [0x474552, 0x979c87, 0x543f3a, 1.035, 1.13, 'cap'],
  打折: [0x262238, 0x618e89, 0x28233b, 1.1, 1, 'rag'],
  美丽: [0x4f3952, 0xa54e6f, 0x191b27, 1, 0.97, 'tail'],
  金长老: [0x7d5b2a, 0xe9bf59, 0x56342c, 1.06, 1.03, 'cap'],
  银长老: [0x85858e, 0xdcdcd1, 0x322f3b, 1.01, 1.07, 'cap'],
  怪声: [0x242536, 0x3c4352, 0x252436, 1, 1, 'rag'],
  食客: [0x375a65, 0xc79965, 0x624536, 1, 1, 'cap'],
  食客甲: [0x3a4a5b, 0x715548, 0x484441, 1.05, 1.04, 'scholar'],
  食客乙: [0x647675, 0xb39981, 0x605143, 0.97, 1.11, 'band'],
  客人: [0x534647, 0x925143, 0x342b23, 1.01, 1, 'cap'],
  路人: [0x676d52, 0x3e4338, 0x402e29, 0.97, 1.06, 'rag'],
  燕小六: [0x835137, 0xd4ac6a, 0x462925, 0.99, 1.13, 'deputy'],
  邢育森: [0x344879, 0x8495ba, 0x1e2539, 1.055, 1.1, 'hat'],
  佟湘玉: [0xd28b96, 0x8d2937, 0x822634, 1, 0.96, 'pin'],
  郭芙蓉: [0x202134, 0x19728e, 0x205974, 1.015, 0.96, 'tail'],
  小青: [0x242031, 0x844996, 0x613972, 0.98, 0.93, 'tail'],
  白展堂: [0xeee1c2, 0x332e35, 0x443c3a, 1.07, 1.02, 'long'],
  李大嘴: [0x38424a, 0x986e4a, 0x684432, 1.01, 1.27, 'band'],
  吕秀才: [0x928f85, 0xe3dcc4, 0x594c44, 1.03, 0.98, 'scholar'],
  莫小贝: [0xad3638, 0xec9090, 0xd87955, 0.775, 0.92, 'twin'],
  小米: [0x544947, 0x998269, 0x5c3727, 0.97, 1, 'rag'],
  王公子: [0x425c74, 0x8296a2, 0x344255, 1, 1, 'cap'],
}

const maps = new Map()
// The film-set daydream uses the same company under the script's alternate credits.
const players = { 姜超: '李大嘴', 姚晨: '郭芙蓉', 沙溢: '白展堂', 喻恩泰: '吕秀才', 闫妮: '佟湘玉' }
export async function preload(faces) {
  const loader = new T.TextureLoader()
  await Promise.all(
    Object.entries(faces).map(async ([name, url]) => {
      const map = await loader.loadAsync(url)
      map.colorSpace = T.SRGBColorSpace
      map.magFilter = map.minFilter = T.NearestFilter
      map.generateMipmaps = false
      maps.set(name, map)
    }),
  )
}

// Rings from chin to forehead. The nose and brow use narrower central ridges.
// UVs project the original pixels from the front. Keep the side of the skull
// unprojected so the eye never wraps around to the ear.
// Coordinates in each 96 x 128 crop. The off-axis faces need different lid slopes.
const eyes = {
  姬无命: [26, 50, 68, 55],
  窦先生: [22, 53, 60, 43],
  朱先生: [17, 51, 58, 49],
  大嘴娘: [27, 48, 67, 48],
  慕容嫣: [22, 47, 64, 50],
  展红绫: [26, 55, 66, 49],
  米铺伙计: [23, 50, 63, 56],
  蕙兰父: [25, 51, 61, 57],
  杨蕙兰: [22, 49, 63, 56],
  上官云顿: [24, 50, 64, 50],
  燕小六: [30, 51, 65, 47],
  邢育森: [22, 48, 68, 48],
  佟湘玉: [27, 53, 74, 54],
  郭芙蓉: [26, 57, 69, 56],
  白展堂: [24, 55, 69, 55],
  吕秀才: [31, 56, 73, 48],
  李大嘴: [24, 57, 64, 58],
  莫小贝: [27, 57, 69, 51],
  小青: [29, 54, 71, 56],
  小米: [21, 53, 59, 56],
}
function animateEyes(image, name) {
  if (!image || !eyes[name]) return { photo: image, draw: () => {} }
  const [x1, y1, x2, y2] = eyes[name]
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  // Draw lids in landmark space, then bake a real half-resolution texture.
  const patch = document.createElement('canvas')
  patch.width = 48
  patch.height = 64
  const bake = patch.getContext('2d', { willReadFrequently: true })
  const photo = new T.CanvasTexture(patch)
  photo.colorSpace = T.SRGBColorSpace
  photo.generateMipmaps = false
  photo.minFilter = photo.magFilter = T.NearestFilter
  const src = image.image
  let last
  function draw(blink, gaze, squint) {
    const lid = Math.min(4, Math.round(blink * 5 + squint))
    const key = lid * 16 + gaze
    if (last === key) return
    last = key
    ctx.drawImage(src, 0, 0)
    for (const [x, y] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.atan2(y2 - y1, x2 - x1))
      ctx.beginPath()
      ctx.ellipse(0, 0, 11.8, 5.7, 0, 0, Math.PI * 2)
      ctx.clip()
      // Shift the iris within the aperture. Draw lids with the adjacent skin tone.
      if (gaze) {
        ctx.drawImage(src, x - 9, y - 4, 18, 8, -9 + gaze * 0.73, -4, 18, 8)
      }
      if (lid) {
        const edge = -4 + lid * 1.65
        ctx.beginPath()
        ctx.moveTo(-12, -7)
        ctx.lineTo(-12, 0)
        ctx.quadraticCurveTo(0, 2 * edge, 12, 0)
        ctx.lineTo(12, -7)
        ctx.closePath()
        ctx.save()
        ctx.clip()
        ctx.drawImage(src, x - 12, y + 6, 24, 4, -12, -7, 24, 14)
        ctx.restore()
        ctx.strokeStyle = 'rgba(38,16,18,.84)'
        ctx.lineWidth = 1.45
        ctx.beginPath()
        ctx.moveTo(-10, 0)
        ctx.quadraticCurveTo(0, 2 * edge, 10, 0)
        ctx.stroke()
      }
      ctx.restore()
    }
    bake.drawImage(canvas, 0, 0, 48, 64)
    // Pack the animated portrait into 5-bit channels. Local contrast at
    // the native texel scale preserves the eyebrow and eyelid silhouettes.
    const pixels = bake.getImageData(0, 0, 48, 64)
    const srcPixels = pixels.data.slice()
    for (let i = 0; i < srcPixels.length; i++) {
      if (i % 4 === 3) continue
      const base = srcPixels[i]
      const edge =
        i >= 192 && i < srcPixels.length - 192
          ? base - (srcPixels[i - 192] + srcPixels[i + 192] + srcPixels[i - 4] + srcPixels[i + 4]) * 0.25
          : 0
      const gain = name === '佟湘玉' || name === '邢育森' || name === '莫小贝' ? 1.16 : 1.02
      pixels.data[i] =
        (Math.min(31, Math.max(0, Math.round(((base * gain + 0.82 * edge) * 31) / 255))) * 255) / 31
    }
    bake.putImageData(pixels, 0, 0)
    photo.needsUpdate = true
  }
  return { photo, draw }
}

function portrait(head, name) {
  const { photo, draw } = animateEyes(maps.get(name), name)
  // Eight bands, six panels across. Carry expression in the print. Keep
  // dedicated lip edges, a single nose apex and broad temple/jaw planes.
  const rows = [
    [-0.114, 0.032, 0.061, 0.003, 0.99],
    [-0.092, 0.062, 0.08, 0.004, 0.9],
    [-0.065, 0.073, 0.091, 0.006, 0.775],
    [-0.063, 0.073, 0.091, 0.006, 0.755],
    [-0.045, 0.08, 0.088, 0.005, 0.678],
    [-0.032, 0.084, 0.086, 0.029, 0.612],
    [0.004, 0.087, 0.085, 0.011, 0.435],
    [0.024, 0.086, 0.09, 0.007, 0.335],
    [0.088, 0.08, 0.082, 0.001, 0.015],
  ]
  const positions = [],
    uv = [],
    triangles = [],
    lips = [],
    mouth = [],
    brows = []
  const cols = [-1, -0.71, -0.34, 0, 0.34, 0.71, 1]
  const count = cols.length
  for (const [i, [y, w, d, n, v]] of rows.entries()) {
    for (const [j, u] of cols.entries()) {
      const z = d * Math.sqrt(1 - 0.94 * u * u) + n * Math.max(0, 1 - Math.abs(u) * 4.4)
      const k = positions.length / 3
      positions.push(w * u, y, z)
      let x = 0.5 + (u * w) / 0.17
      let sy = v
      // Match off-axis frames and keep the source channel logo above the hat.
      if (name === '吕秀才') {
        x = 0.57 + 0.82 * (x - 0.5)
        sy += 0.06 * (0.5 - x)
      }
      if (name === '李大嘴') sy = Math.max(0.104, v)
      if (name === '邢育森') {
        sy = v * 0.99
        x = 0.482 + (x - 0.5) * (0.94 - 0.39 * Math.max(0, v - 0.53))
      }
      if (name === '佟湘玉') {
        x -= 0.038
        sy += 0.029 * Math.max(0, 1 - Math.abs(v - 0.76) * 6)
      }
      if (name === '郭芙蓉' || name === '小青') x = 0.5 + (x - 0.5) * 0.88
      uv.push(x, 1 - sy)
      // Both materials share the lip vertices, keeping the seam closed in profile.
      const faces = i === 3 && j >= 3 && j <= 4 ? lips : triangles
      if (i && j) faces.push(k - count - 1, k - count, k, k - count - 1, k, k - 1)
      if (i === 7 && Math.abs(u) < 0.9) brows.push([k, y, Math.abs(u)])

      if (i < 4)
        mouth.push([
          k,
          y,
          i < 2 ? 0.65 : Math.max(0, 1 - Math.abs(u) * 2.5) * (i === 2 ? 1 : 0.18),
          i < 2 ? 0 : Math.max(0, 1 - Math.abs(Math.abs(u) - 0.42) * 3),
        ])
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(triangles.concat(lips))
  geo.addGroup(0, triangles.length, 0)
  geo.addGroup(triangles.length, lips.length, 1)
  geo.computeVertexNormals()
  const m = photo
    ? new T.MeshLambertMaterial({
        map: photo,
        emissiveMap: photo,
        emissive:
          name === '燕小六'
            ? new T.Color(0.91, 0.86, 0.85)
            : name === '邢育森'
              ? new T.Color(2.54, 2.04, 1.69)
              : new T.Color(2.08, 2.04, 1.94),
        color: 0x746d70,
        side: T.DoubleSide,
      })
    : new T.MeshLambertMaterial({ color: skin })
  const mouthMaterial = new T.MeshBasicMaterial({ color: 0x39141a, side: T.DoubleSide })
  add(head, new T.Mesh(geo, [m, mouthMaterial]))
  if (!photo) {
    for (const side of [-1, 1]) ball(head, ink, side * 0.033, 0.002, 0.083, 0.021, 0.009, 0.009)
    ball(head, ink, 0, -0.069, 0.099, 0.044, 0.004, 0.005)
  }
  return (open, blink, expression, smile, gaze, squint) => {
    draw(blink, gaze, squint)
    for (const [k, y, weight, corner] of mouth)
      geo.attributes.position.setY(k, y - open * weight + smile * corner * 0.004)

    for (const [k, y, x] of brows)
      geo.attributes.position.setY(k, y - blink * 0.003 + (1 - blink) * expression * (1 - x))
    geo.attributes.position.needsUpdate = true
  }
}

function hairstyle(head, style, trim) {
  const cap = group(head)
  ball(cap, 0x503531, 0, -0.033, 0.01, 0.159, 0.15, 0.126)
  ball(cap, hair, 0, 0.034, -0.027, 0.197, 0.223, 0.205)
  ball(cap, hair, 0, 0.092, 0.007, 0.179, 0.104, 0.181)
  if (style === 'pin' || style === 'tail' || style === 'long' || style === 'twin') {
    for (const side of [-1, 1]) {
      ball(cap, hair, side * 0.061, 0.083, 0.046, 0.086, 0.127, 0.085).rotation.z = side * 0.714
      beam(cap, hair, [side * 0.079, 0.057, 0.063], [side * 0.085, -0.041, 0.039], 0.017)
    }
  }
  for (const side of [-1, 1]) {
    ball(cap, 0x64413b, side * 0.083, -0.017, 0.005, 0.027, 0.055, 0.033)
    ball(cap, hair, side * 0.08, 0.034, 0.039, 0.028, 0.121, 0.041).rotation.z = side * 0.14
    if (style === 'pin' || style === 'twin') {
      ball(cap, hair, side * 0.076, 0.058, -0.08, 0.111, 0.124, 0.108)
      ball(cap, trim, side * 0.117, 0.074, -0.051, 0.032)
      cyl(cap, gold, side * 0.091, -0.063, 0.013, 0.0025, 0.048)
      ball(cap, trim, side * 0.091, -0.088, 0.013, 0.015, 0.025, 0.015)
      beam(cap, hair, [side * 0.075, 0.062, 0.065], [side * 0.08, -0.106, 0.042], 0.009)
    }
  }
  if (style === 'hat') {
    drape(cap, fabric('帽檐', ink, [0.84, 1.02, 1.43]), [
      [0.178, 0.002, 0.002, 0, 0],
      [0.174, 0.122, 0.107, 0, 0.02],
      [0.149, 0.12, 0.106, 0, 0.2],
      [0.088, 0.114, 0.105, 0.004, 0.54],
      [0.057, 0.112, 0.104, 0.009, 0.94],
    ])
    drape(cap, new T.MeshLambertMaterial({ color: 0x201c68, emissive: 0x151437, map: cloth }), [
      [0.084, 0.115, 0.108, 0.003, 0],
      [0.057, 0.113, 0.106, 0.011, 1],
    ])
    return batch(cap)
  }
  if (style === 'deputy' || style === 'patrol') {
    const hat = style === 'deputy' ? 0x815135 : 0x48677c
    cyl(cap, hat, 0, 0.108, -0.018, 0.114, 0.099, 0.133, 9).rotation.x = -0.23
    cyl(cap, ink, 0, 0.076, 0.004, 0.116, 0.056, 0.12, 10)
    for (let j = 0; j < 3; j++)
      cyl(
        cap,
        style === 'deputy' ? ivory : hat,
        0,
        0.056 + j * 0.017,
        0.004,
        0.118 + j * 0.001,
        0.008,
        0.119 + j * 0.001,
        10,
      )
    return batch(cap)
  }
  if (style === 'cap') {
    cyl(cap, 0x34465e, 0, 0.116, 0, 0.121, 0.138, 0.102, 12)
    cyl(cap, 0x24365a, 0, 0.068, 0, 0.123, 0.046, 0.12, 12)
    box(cap, gold, 0, 0.068, 0.12, 0.027, 0.031, 0.009).rotation.z = pi / 4
    return batch(cap)
  }
  if (style === 'band' || style === 'rag') {
    cyl(cap, style === 'band' ? trim : ink, 0, 0.068, 0, 0.114, 0.06, 0.102, 11).rotation.z = -0.046
    return batch(cap)
  }
  if (style !== 'twin') {
    ball(cap, hair, 0, 0.145, -0.05, 0.104, 0.111, 0.099)
    cyl(cap, style === 'pin' ? gold : trim, 0, 0.124, -0.05, 0.056, 0.024)
    if (style === 'pin') beam(cap, gold, [-0.16, 0.077, -0.054], [0.166, 0.14, -0.057], 0.006)
    if (style === 'scholar') box(cap, 0x433933, 0, 0.154, -0.046, 0.097, 0.082, 0.102)
    if (style === 'tail' || style === 'long') {
      ball(cap, hair, 0, -0.12, -0.124, style === 'tail' ? 0.098 : 0.175, 0.52, 0.102).rotation.x = 0.19
      for (const s of [-1, 1]) {
        beam(cap, trim, [s * 0.04, 0.124, -0.083], [s * 0.066, -0.266, -0.178], 0.011)
        if (style === 'long') beam(cap, hair, [s * 0.08, 0.064, 0.047], [s * 0.096, -0.263, 0.094], 0.016)
      }
    }
  }
  batch(cap)
}

// Vary each gore's radius to keep folds visible as the camera moves.
function robeSkirt(p, color, trim, short) {
  const h = short ? 0.58 : 0.8
  const geo = new T.CylinderGeometry(0.155, 0.308, h, 14, 3, true)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const k = (0.5 - pos.getY(i) / h) * 0.075 * Math.cos((i % 33) * pi)
    pos.setX(i, pos.getX(i) * (1 + k))
    pos.setZ(i, pos.getZ(i) * (0.71 + k))
  }
  geo.computeVertexNormals()
  add(
    p,
    new T.Mesh(geo, new T.MeshLambertMaterial({ color, map: cloth, side: T.DoubleSide, flatShading: true })),
    0,
    -h / 2,
    0,
  )
  cyl(p, trim, 0, -h + 0.016, 0, 0.314, 0.033, 0.306, 16).scale.z *= 0.735
  beam(p, trim, [0.04, -0.018, 0.121], [-0.152, -h, 0.203], 0.022)
  beam(p, ivory, [0.067, -0.018, 0.114], [-0.129, -h, 0.206], 0.006)
}
// Drape the episode fabric around a series of elliptical sections. Each row
// specifies height, width, depth, front sag and the vertical texture coordinate.
function drape(parent, material, rings, repeats = 2) {
  const xyz = [],
    uv = [],
    indices = [],
    colors = []
  const steps = 12
  for (const [i, [height, w, d, drop, v]] of rings.entries()) {
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        a = (t - 0.5) * 2 * pi
      const front = Math.max(0, Math.cos(a))
      const crease = Math.sin(a * 9 + i * 0.19) * 0.012 + Math.cos(a * 15) * 0.008
      const k = xyz.length / 3
      xyz.push(w * Math.sin(a) * (1 + crease), height - drop * front ** 4, d * Math.cos(a) * (1 + crease))
      uv.push(0.1 + 0.8 * Math.abs(2 * ((t * repeats + 0.25) % 1) - 1), 1 - v)
      const shade = (0.84 + crease * 8 + 0.15 * Math.sin(a + 0.7)) * (i === 0 ? 0.72 : 1)
      colors.push(shade, shade, shade)
      if (i && j) indices.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [key, arr, size] of [
    ['position', xyz, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, size))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  material.side = T.DoubleSide
  material.vertexColors = true
  add(parent, new T.Mesh(geo, material))
}

function fabric(swatch, base, light) {
  const map = maps.get(swatch)
  if (!map) return new T.MeshLambertMaterial({ color: base, map: cloth })
  return new T.MeshLambertMaterial({
    map,
    color: 0x8b8992,
    emissiveMap: map,
    emissive: new T.Color(...light),
  })
}

// Construct the skin, binding and folded silk along shared edges so that
// the collar stays flush with the robe even when the actor leans forward.
function gown(suit, style, trim, outer, neckColor) {
  const sections = [
    [0.585, 0.056, 0.054, 0, 0],
    [0.516, 0.06, 0.06, 0.008, 0.12],
    [0.505, 0.072, 0.076, 0.093, 0.18],
    [0.481, 0.087, 0.094, 0.117, 0.23],
    [0.471, 0.103, 0.099, 0.126, 0.25],
    [0.455, 0.163, 0.119, 0.14, 0.32],
    [0.429, 0.242, 0.132, 0.13, 0.45],
    [0.384, 0.263, 0.146, 0.122, 0.56],
    [0.341, 0.249, 0.151, 0.109, 0.65],
    [0.236, 0.194, 0.141, 0.082, 0.8],
    [0.132, 0.174, 0.132, 0.046, 0.91],
    [0.033, 0.159, 0.107, 0, 0.99],
  ]
  const neckline = style === 'pin' ? 0x932135 : trim
  const xyz = [],
    uv = [],
    indices = [],
    colors = []
  const steps = 40
  const geo = new T.BufferGeometry()
  for (const [i, [h, w, d, sag, v]] of sections.entries()) {
    for (let j = 0; j <= steps; j++) {
      const a = (j / steps - 0.5) * pi * 2
      const u = Math.sin(a),
        front = Math.max(0, Math.cos(a))
      const fold = Math.sin(16 * a + v * 6) * 0.006 + Math.sin(25 * a - v * 9) * 0.003
      const f = i < 5 ? 0 : fold
      const k = xyz.length / 3
      const neckDepth = i === 2 ? 0.051 : i === 3 ? 0.046 : i === 4 ? 0.045 : 0
      xyz.push(
        (w + f) * u,
        h - sag * (front > 0 ? 1 - Math.abs(u) : 0),
        (d + f) * Math.cos(a) + neckDepth * front ** 2,
      )
      const repeat = (j / steps) * 5 + 0.25
      uv.push(0.045 + 0.91 * Math.abs(2 * (repeat % 1) - 1), v)
      const shade = (0.85 + 0.22 * Math.sin(a + 1) + f * 12) * (i === 0 ? 0.18 : i === 1 ? 0.36 : 1)
      colors.push(shade, shade, shade)
      if (i && j) indices.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1)
    }
    if (i) geo.addGroup((i - 1) * steps * 6, steps * 6, i <= 2 ? 0 : i === 3 ? 1 : i === 4 ? 2 : 3)
  }
  geo.setIndex(indices)
  for (const [key, arr, size] of [
    ['position', xyz, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, size))
  geo.computeVertexNormals()
  const fabricMat = outer.clone()
  if (style === 'pin') {
    fabricMat.color.setRGB(0.08, 0.08, 0.08)
    fabricMat.emissive.setRGB(1.55, 0.8, 1.08)
  }
  const materials = [
    new T.MeshBasicMaterial({ color: neckColor }),
    new T.MeshBasicMaterial({ color: neckline, map: cloth }),
    new T.MeshBasicMaterial({ color: new T.Color(neckline).multiplyScalar(0.36) }),
    fabricMat,
  ]
  for (const m of materials) {
    m.side = T.DoubleSide
    m.vertexColors = true
  }
  add(suit, new T.Mesh(geo, materials))
}

function cape(suit, trim) {
  const collar = new T.MeshLambertMaterial({ color: 0x242849, emissive: 0x141628, map: cloth })
  // High striped stand collar for the constable and overlapping lapels for the innkeeper.
  drape(suit, collar, [
    [0.529, 0.065, 0.068, 0.035, 0],
    [0.477, 0.091, 0.093, 0.069, 1],
  ])

  for (let k = 0; k < 3; k++) {
    const y = 0.524 - k * 0.012,
      w = 0.072 + k * 0.006
    drape(suit, new T.MeshBasicMaterial({ color: 0x9798ac }), [
      [y, w, w, 0.04 + k * 0.008, 0],
      [y - 0.004, w + 0.002, w + 0.003, 0.04 + k * 0.008, 1],
    ])
  }
  drape(
    suit,
    fabric('披领', trim, [1.45, 1.86, 2.34]),
    [
      [0.503, 0.089, 0.099, 0.046, 0.03],
      [0.484, 0.151, 0.136, 0.073, 0.19],
      [0.462, 0.223, 0.151, 0.083, 0.47],
      [0.407, 0.279, 0.17, 0.077, 0.73],
      [0.355, 0.298, 0.182, 0.05, 0.92],
    ],
    1,
  )
}
const wardrobe = {
  peach: [0xc98869, 0xffede1, 0xab3a32, 1, 0.96, 'pin'],
  crimson: [0x962634, 0x603743, 0x3d1f2a, 1, 0.96, 'pin'],
  green: [0x75a08a, 0xcce6db, 0xb56139, 1.015, 0.96, 'tail'],
  greenMan: [0x486454, 0x8fa88c, 0x56392d, 1.015, 0.96, 'scholar'],
  stripe: [0x91837d, 0x393130, 0x382c27, 1.07, 1.02, 'long'],
  black: [0x222331, 0x383a48, 0x161927, 1.07, 1.02, 'long'],
  monkey: [0xa17027, 0xf2bf4a, 0x552918, 1.07, 1.02, 'band'],
  school: [0x942c37, 0xfbba83, 0x941e22, 0.775, 0.92, 'twin'],
  maid: [0x7aa8a9, 0xdce3d7, 0x7b2f36, 1.015, 0.96, 'tail'],
  white: [0xe6dcd5, 0xfdf1e4, 0x909b9c, 1.015, 0.96, 'tail'],
  jade: [0x408379, 0x8c4d92, 0x63294a, 1.015, 0.96, 'tail'],
  coat: [0x242a3c, 0xddd0bd, 0x434844, 1.015, 0.96, 'tail'],
  blue: [0x316486, 0x9fb5cb, 0x243349, 0.99, 1.13, 'patrol'],
}
export function actor(parent, name, outfit) {
  name = players[name] ?? name
  const maid = !!outfit
  const [robe, trim, sash, size, width, style] = wardrobe[outfit] ?? costumes[name]
  const outer =
    style === 'hat'
      ? fabric('肩披', robe, [1.41, 1.9, 2.25])
      : style === 'pin' && !outfit
        ? fabric('粉衫', robe, [1.67, 0.86, 0.99])
        : new T.MeshLambertMaterial({ map: cloth, color: robe })
  const root = group(parent),
    body = group(root),
    chest = group(body, 0, 0.97, 0)
  root.scale.set(size * width, size, size)
  const shadows = group(root)
  shadow(shadows, 0, 0, 1.01, 0.64)
  shadow(shadows, 0, 0, 0.65, 0.38, 0.016)
  const legs = [],
    knees = [],
    feet = [],
    hands = [],
    arms = [],
    elbows = []
  for (const s of [-1, 1]) {
    const leg = group(body, s * 0.095, 0.84, 0)
    cyl(leg, sash, 0, -0.187, 0, 0.078, 0.395, 0.092)
    const knee = group(leg, 0, -0.37, 0)
    cyl(knee, sash, 0, -0.113, 0, 0.071, 0.266, 0.081)
    cyl(knee, ink, 0, -0.282, 0, 0.067, 0.264, 0.078)
    const foot = group(knee, 0, -0.37, 0)
    ball(foot, ink, 0, -0.04, 0.034, 0.136, 0.105, 0.259)
    box(foot, ivory, 0, -0.083, 0.034, 0.12, 0.019, 0.218)
    legs.push(leg)
    knees.push(knee)
    feet.push(foot)
    batch(foot)
    const arm = group(chest, s * 0.185, 0.37, 0)
    ball(arm, outer, 0, -0.033, 0, 0.159, 0.145, 0.167)
    cyl(arm, outer, 0, -0.161, 0, 0.091, 0.295, 0.086, 10, 'cloth')
    const fore = group(arm, 0, -0.292, 0)
    ball(fore, outer, 0, 0, 0, 0.185, 0.164, 0.19)
    cyl(fore, outer, 0, -0.129, 0, 0.122, 0.272, 0.092, 10, 'cloth')
    cyl(fore, trim, 0, -0.252, 0, 0.126, 0.057, 0.119)
    cyl(fore, ivory, 0, -0.288, 0, 0.099, 0.021)
    const hand = group(fore, 0, -0.286, 0)
    const palm = new T.MeshLambertMaterial({ color: 0x674538, emissive: 0x9a5c40 })
    ball(hand, palm, 0, -0.046, 0, 0.084, 0.122, 0.05)
    ball(hand, palm, -s * 0.042, -0.063, -0.007, 0.031, 0.079, 0.031).rotation.z = -s * 0.51
    for (let finger = 0; finger < 4; finger++) {
      const len = [0.072, 0.078, 0.073, 0.06][finger]
      const x = s * (finger - 1.5) * 0.019
      cyl(hand, palm, x, -0.081 - len / 2, 0, 0.008, len, 0.01, 6).rotation.z = x * 3
      ball(hand, palm, x * 1.11, -0.081 - len, 0, 0.016)
    }
    hands.push(hand)
    batch(hand)
    arms.push(arm)
    elbows.push(fore)
  }
  const suit = group(chest)
  robeSkirt(suit, robe, trim, ['hat', 'tail'].includes(style) && !maid)
  if (style === 'hat') {
    cyl(suit, robe, 0, 0.116, 0, 0.161, 0.239, 0.18, 12, 'cloth').scale.z *= 0.711
    cyl(suit, robe, 0, 0.307, 0, 0.178, 0.16, 0.211, 12, 'cloth').scale.z *= 0.69
    cyl(suit, robe, 0, 0.431, 0, 0.21, 0.093, 0.086, 12, 'cloth').scale.z *= 0.69
    const neckColor = 0x774940
    const neck = new T.MeshLambertMaterial({ color: 0x3b3232, emissive: neckColor })
    drape(suit, neck, [
      [0.599, 0.058, 0.053, 0, 0],
      [0.532, 0.056, 0.059, 0.002, 0.33],
      [0.502, 0.066, 0.067, 0.025, 0.65],
      [0.477, 0.079, 0.08, 0.061, 1],
    ])
    cape(suit, trim)
  } else {
    gown(suit, style, trim, outer, style === 'pin' ? 0xad6955 : 0xa4634d)
  }

  cyl(suit, sash, 0, 0.015, 0, 0.179, 0.102, 0.174, 12).scale.z *= 0.766
  box(suit, gold, 0, 0.015, 0.137, 0.074, 0.044, 0.01)
  if (style === 'hat' || (style === 'tail' && !maid)) {
    beam(suit, ink, [-0.318, 0.585, -0.165], [0.347, -0.495, -0.19], 0.047)
    beam(suit, gold, [-0.189, 0.599, -0.156], [-0.378, 0.486, -0.156], 0.025)
    beam(suit, sash, [-0.414, 0.745, -0.166], [-0.284, 0.536, -0.166], 0.037)
  }
  if (style === 'long') {
    beam(suit, ink, [0.156, 0.439, 0.078], [-0.15, 0.044, 0.131], 0.108)
    for (let i = 0; i < 4; i++)
      beam(suit, ivory, [0.126 + i * 0.018, 0.43, 0.14], [-0.184 + i * 0.018, 0.04, 0.175], 0.003)
  }
  batch(suit)
  const head = group(chest, 0, 0.623, 0.014)
  head.scale.set((style === 'twin' ? 1.2 : 1.06) / width, style === 'twin' ? 1.2 : 1.06, 1)
  const jaw = portrait(head, name)
  hairstyle(head, style, trim)
  const veil = group(head)
  const bridal = group(head)
  box(bridal, 0xc81c26, 0, 0.123, 0, 0.32, 0.06, 0.31, 'cloth')
  for (const s of [-1, 1]) {
    box(bridal, 0xbc1921, s * 0.149, -0.075, 0, 0.031, 0.39, 0.32, 'cloth')
    box(bridal, 0xd12124, 0, -0.078, 0.146 * s, 0.32, 0.39, 0.019, 'cloth')
    box(bridal, gold, 0, -0.237, 0.16 * s, 0.325, 0.023, 0.012)
    for (let i = -2; i <= 2; i++) box(bridal, gold, i * 0.058, -0.268, s * 0.159, 0.011, 0.053, 0.012)
  }
  batch(bridal)
  box(veil, ivory, 0, -0.063, 0.092, 0.145, 0.076, 0.029, 'cloth')
  for (const s of [-1, 1]) beam(veil, ivory, [s * 0.071, -0.026, 0.1], [s * 0.088, 0.012, 0.018], 0.006)
  return {
    root,
    head,
    hands,
    pose(
      t,
      {
        talk,
        aperture,
        look,
        walk,
        freeze,
        crouch,
        reach,
        hit,
        point,
        stride,
        flight,
        blink,
        glance,
        phase,
        lift,
        beat,
        anger,
        ask,
        smile,
        signal,
        lean,
        side,
        flinch,
        press = 0,
        knock = 0,
        strike = 0,
        gait = 1,
        mask = false,
        sit = false,
        bed = false,
        recline = 0,
        recoil = 0,
        holdLoad = 0,
        lookDown = 0,
        dance = 0,
        clap = 0,
        shiver = 0,
        nod = 0,
        shake = 0,
        veil: covered = 0,
        sweep: sweeping = 0,
        scrub = 0,
        offer = 0,
        groom = 0,
        liftPot = 0,
        exercise = 0,
        kick = 0,
        stagger = 0,
        eat = 0,
        playPipe = 0,
        phone = 0,
        selfSlap = 0,
        pour = 0,
        embrace = 0,
        listenDoor = 0,
        applaud = 0,
      },
    ) {
      veil.visible = mask
      bridal.visible = covered > 0.01
      bridal.rotation.x = (1 - covered) * -1.8
      bridal.position.y = (1 - covered) * 0.25
      clap = Math.max(clap, applaud)
      const heave = Math.sin(3.7 * t),
        wobble = Math.sin(5.5 * t),
        exerciseBeat = 0.5 + 0.5 * Math.sin(t * 4.7)
      shadows.visible = !bed && !flight
      const climb = flight && stairPose(flight, size, 0.74)
      const cycle = stride ?? t * 10.4 + phase
      const step = walk ? gait * Math.sin(cycle) : 0
      const breath = Math.sin(t * 2.27 + phase)
      const sway = Math.sin(t * 1.45 + phase)
      const bend = 0.97 * Number(crouch ?? 0)
      const dip = walk ? 0.058 * step * step : 0
      body.position.x = freeze ? 0 : walk ? 0.03 * Math.cos(cycle) : 0.026 * sway + 0.018 * side
      body.position.y = freeze ? 0 : -0.74 * (1 - Math.cos(bend)) - dip
      if (climb) body.position.y = climb.pelvis
      // Rotate about the pelvis so the pillow and mattress stay in contact.
      body.rotation.x = -recline * 1.42
      body.position.z = -Number(bed) * 0.84 * Math.sin(body.rotation.x)
      if (bed || sit)
        body.position.y = mix(
          body.position.y,
          (bed ? 0 : 0.51) - 0.84 * Math.cos(body.rotation.x),
          sit ? 1 : Number(bed),
        )
      chest.position.y = 0.97 + (freeze ? 0 : 0.01 * breath + 0.009 * beat)
      chest.rotation.x = freeze
        ? -0.14
        : 0.015 * breath +
          0.058 * lift +
          0.042 * beat +
          0.27 * bend +
          0.19 * Number(!!hit) +
          lean -
          (bed ? -0.18 : 0.78) * recoil +
          0.34 * press -
          0.061 * flinch +
          (walk ? 0.118 : 0)
      chest.rotation.y = freeze ? 0 : 0.065 * sway + 0.083 * step + 0.076 * side - 0.11 * point
      chest.rotation.z = freeze ? 0 : -0.026 * sway + 0.038 * step + 0.038 * side - 0.24 * recoil
      head.rotation.y = look + (freeze ? 0 : 0.046 * Math.sin(t * 3.2 + phase) * lift)
      head.rotation.z = freeze ? -0.16 : 0.12 * ask - 0.132 * smile - 0.047 * side + 0.019 * breath
      head.rotation.x = freeze
        ? 0
        : 0.092 * beat +
          0.041 * anger -
          0.105 * ask -
          0.053 * flinch -
          0.54 * lean -
          0.018 * breath +
          0.024 * Math.sin(t * 7 + phase) * lift
      head.rotation.x += lookDown * 0.27 + nod * 0.23
      head.rotation.y += shake * 0.35
      chest.rotation.z += shiver * 0.054 * Math.sin(t * 31)
      chest.rotation.x +=
        scrub * (0.31 + 0.09 * wobble) +
        0.14 * sweeping +
        0.21 * embrace -
        0.24 * kick +
        0.16 * stagger * heave
      chest.rotation.y += 0.49 * sweeping * heave + 0.15 * scrub * wobble + 0.41 * listenDoor
      chest.rotation.z += 0.34 * stagger * wobble + 0.15 * listenDoor
      head.rotation.z += 0.15 * stagger * heave + 0.21 * phone + 0.17 * listenDoor
      head.rotation.x += 0.16 * scrub + 0.13 * eat * wobble
      body.position.x += 0.21 * stagger * heave
      body.position.y -= exercise * (0.44 + 0.16 * exerciseBeat)
      body.rotation.x -= exercise * (0.37 + 0.76 * exerciseBeat)
      if (bed) {
        head.rotation.y = -0.47 + look * 0.4
        head.rotation.x += 0.22 * recline
      }
      jaw(
        0.011 * (aperture ?? (talk ? Math.abs(Math.sin(t * 16)) : 0)),
        blink,
        freeze ? 0 : 0.012 * ask - 0.01 * anger + 0.006 * smile + 0.006 * flinch,
        smile,
        glance,
        freeze ? 0 : 0.9 * anger + 0.68 * smile,
      )
      for (let j = 0; j < 2; j++) {
        const s = j * 2 - 1
        const accent = lift * (0.54 + 0.37 * side * s) + beat * 0.28
        const sweep = walk ? -0.48 * step * s : 0
        const thrust = j === 0 ? point : signal
        const hold = Math.max(reach, holdLoad) * (1 - thrust)
        const rest = 1 - thrust - hold
        arms[j].rotation.x = freeze
          ? -0.97
          : -(
              rest * (0.08 + 0.39 * accent + 0.031 * breath + sweep + 0.51 * recoil) +
              0.81 * hold +
              (j ? 1.36 : 1.54) * thrust
            )
        arms[j].rotation.z =
          s *
          (freeze
            ? 0.65
            : 0.148 +
              0.052 * accent +
              0.135 * anger +
              0.052 * hold -
              0.078 * thrust +
              0.57 * recoil +
              0.034 * sway)
        if (j === 0) arms[j].rotation.x += 0.14 * press
        elbows[j].rotation.x = freeze
          ? -0.14
          : -(
              rest * (0.19 + 0.67 * accent + 0.066 * breath + 0.07 * step * s + 0.12 * flinch) +
              hold * 0.55 +
              thrust * (j ? 1.91 : 0.11)
            )
        if (bed) {
          arms[j].rotation.x = -0.06 - 0.08 * accent
          arms[j].rotation.z = s * 0.12
          elbows[j].rotation.x = -0.32 - 0.25 * accent
        }
        if (!j && knock) {
          arms[j].rotation.x = mix(arms[j].rotation.x, -0.61 - 0.83 * strike, knock)
          arms[j].rotation.z = mix(arms[j].rotation.z, -0.13, knock)
          elbows[j].rotation.x = mix(elbows[j].rotation.x, -2.11 + 1.66 * strike, knock)
        }
        if (holdLoad) {
          arms[j].rotation.x = mix(arms[j].rotation.x, -0.72, holdLoad)
          arms[j].rotation.z = mix(arms[j].rotation.z, s * 0.32, holdLoad)
          elbows[j].rotation.x = mix(elbows[j].rotation.x, -0.68, holdLoad)
        }
        if (dance) {
          arms[j].rotation.z += s * dance * (0.82 + 0.26 * Math.sin(2 * t + s))
          elbows[j].rotation.x -= dance * 0.51
        }
        if (clap) {
          arms[j].rotation.x = mix(arms[j].rotation.x, -0.72, clap)
          arms[j].rotation.z = mix(arms[j].rotation.z, s * (-0.17 + 0.155 * Math.cos(t * 17)), clap)
          elbows[j].rotation.x = mix(elbows[j].rotation.x, -1.42, clap)
        }
        hands[j].rotation.z = freeze ? 0 : s * (0.18 * accent + 0.22 * hold + 0.22 * signal)
        hands[j].rotation.x = freeze ? 0 : -0.14 * beat + 0.18 * point
        const swing = walk ? gait * Math.max(0, s * Math.cos(cycle)) : 0
        const flex = 2 * bend + 0.69 * swing + 0.23 * recoil
        legs[j].rotation.x = -0.41 * step * s - flex * 0.5
        if (sit || bed)
          legs[j].rotation.x = mix(legs[j].rotation.x, -1.52 - body.rotation.x, sit ? 1 : Number(bed))
        knees[j].rotation.x = sit ? 1.52 : bed ? 0 : flex
        feet[j].rotation.x = -legs[j].rotation.x - knees[j].rotation.x + 0.25 * swing
        // Blend shoulder and elbow targets after dialogue beats. The hand
        // sockets below inherit the resulting movement, including on a seek.
        const poseArm = (weight, pitch, fold, spread) => {
          if (!weight) return
          arms[j].rotation.x = mix(arms[j].rotation.x, pitch, weight)
          elbows[j].rotation.x = mix(elbows[j].rotation.x, fold, weight)
          arms[j].rotation.z = mix(arms[j].rotation.z, s * spread, weight)
        }
        poseArm(offer, -1.21, -0.46, 0.13)
        poseArm(scrub, -0.69 - 0.34 * wobble, -0.44, -0.19)
        poseArm(sweeping, j ? -0.86 : -0.58, -0.61 + 0.27 * heave, -0.24 + s * 0.22 * heave)
        poseArm(embrace, -1.46, -0.42, 0.14)
        poseArm(liftPot, -1.1 - 0.12 * heave, -0.79, 0.04)
        poseArm(playPipe, -0.97, -1.95, -0.04)
        poseArm(exercise, -1.74, -2, 0.13)
        poseArm(stagger, -0.76 + s * 0.57 * heave, -0.38, 1.06 + 0.28 * wobble)
        if (!j) {
          poseArm(groom, -0.88, -1.27, 0.09)
          poseArm(eat, -0.86 - 0.22 * wobble, -1.52 - 0.72 * wobble, -0.29)
          poseArm(pour, -1.29, -0.54, -0.18)
          poseArm(phone, -1, -2.45, -0.12)
          poseArm(selfSlap, -1.36, -1.97, -0.25 + 0.24 * Math.sin(t * 14))
          legs[j].rotation.x -= kick * 1.38
          knees[j].rotation.x += kick * 0.28
        } else poseArm(groom, -1.18 - 0.27 * heave, -2.07, -0.19)
        if (climb) {
          const { hip, knee } = climb.legs[j]
          legs[j].rotation.x = hip
          knees[j].rotation.x = knee
          feet[j].rotation.x = -hip - knee
        }
      }
    },
  }
}
