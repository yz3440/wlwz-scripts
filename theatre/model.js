import * as T from './three.js'
export const pi = Math.PI
export function add(p, o, x = 0, y = 0, z = 0) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
export function group(p, ...xyz) {
  return add(p, new T.Group(), ...xyz)
}
let seed = 403
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
function paint(size, draw, smooth = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d'), size)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  if (!smooth) {
    map.magFilter = T.NearestFilter
    map.minFilter = T.LinearFilter
    map.generateMipmaps = false
  }
  return map
}
function grain(vertical) {
  return paint(64, (c) => {
    c.fillStyle = '#efefef'
    c.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 480; i++) {
      c.fillStyle = random() < 0.5 ? '#50251627' : '#ffffff55'
      c.fillRect(random() * 64, random() * 64, vertical ? 1 : random() * 23, vertical ? random() * 23 : 1)
    }
  })
}
export const cloth = paint(64, (c) => {
  c.fillStyle = '#faf6ed'
  c.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 64; i += 2) {
    c.fillStyle = i % 4 ? '#59423318' : '#ffffff66'
    c.fillRect(i, 0, 1, 64)
    c.fillRect(0, i, 64, 1)
  }
  c.strokeStyle = '#603d3417'
  for (let x = -8; x <= 64; x += 16)
    for (let y = -8; y <= 64; y += 16) {
      c.beginPath()
      c.moveTo(x - 8, y)
      c.lineTo(x, y + 8)
      c.lineTo(x + 8, y)
      c.lineTo(x, y - 8)
      c.closePath()
      c.stroke()
      c.fillStyle = '#603d3417'
      c.fillRect(x - 2, y - 2, 4, 4)
    }
})
const maps = {
  cloth,
  wood: grain(false),
  post: grain(true),
  stone: paint(64, (c) => {
    c.fillStyle = '#dadade'
    c.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = random() < 0.5 ? '#39283420' : '#ffffff66'
      c.fillRect(random() * 64, random() * 64, random() * 5, 2)
    }
    c.strokeStyle = '#695d64'
    c.strokeRect(0, 0, 64, 64)
    c.fillStyle = '#ffffff50'
    c.fillRect(0, 1, 64, 1)
  }),
}
const materials = new Map(),
  geometries = new Map()
function geometry(key, create) {
  if (!geometries.has(key)) geometries.set(key, create())
  return geometries.get(key)
}
function material(color, kind) {
  if (color.isMaterial) return color
  const key = kind + ':' + (color.isColor ? color.getHexString() : color)
  if (!materials.has(key)) {
    const m =
      kind === 'lit'
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshLambertMaterial({ color, map: maps[kind] ?? null, flatShading: !maps[kind] })
    materials.set(key, m)
  }
  return materials.get(key)
}
function mesh(p, geo, c, x, y, z, w, h, d, k) {
  const o = add(p, new T.Mesh(geo, material(c, k)), x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function box(p, c, x, y, z, w, h, d, k) {
  return mesh(
    p,
    geometry('box', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
    k,
  )
}
export function ball(p, c, x, y, z, w, h = w, d = w, k) {
  return mesh(
    p,
    geometry('ball', () => new T.SphereGeometry(0.5, 7, 5)),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
    k,
  )
}
export function cyl(p, c, x, y, z, r, h, top = r, n = 10, k) {
  return mesh(
    p,
    geometry('c' + n + '/' + top / r, () => new T.CylinderGeometry(top / r, 1, 1, n)),
    c,
    x,
    y,
    z,
    r,
    h,
    r,
    k,
  )
}
export function beam(p, c, a, b, size) {
  const v = new T.Vector3(...b).sub(new T.Vector3(...a))
  const mid = new T.Vector3(...a).addScaledVector(v, 0.5)
  const o = box(p, c, ...mid.toArray(), size, v.length(), size, 'post')
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return o
}
const halo = paint(
  128,
  (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(0.4, '#ffffff68')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  },
  true,
)
const shade = new T.MeshBasicMaterial({
  map: halo,
  transparent: true,
  color: 0x0d0717,
  opacity: 0.88,
  depthWrite: false,
})
export function shadow(p, x, z, w, d, y = 0.012) {
  const o = mesh(
    p,
    geometry('plane', () => new T.PlaneGeometry()),
    shade,
    x,
    y,
    z,
    w,
    d,
    1,
  )
  o.rotation.x = -pi / 2
  return o
}
export function glow(p, x, y, z, size, color = 0xff7d2a, opacity = 0.45) {
  const o = add(
    p,
    new T.Sprite(
      new T.SpriteMaterial({ map: halo, color, opacity, depthWrite: false, blending: T.AdditiveBlending }),
    ),
    x,
    y,
    z,
  )
  o.scale.setScalar(size)
  return o
}
export function inscription(p, text, x, y, z, w, h, color = '#ffdf91', vertical = false) {
  const map = paint(512, (c, size) => {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const n = text.length
    c.scale(vertical ? 1 : 1 / n, vertical ? 1 / n : 1)
    c.font = 'bold 440px "Kaiti SC","STKaiti","Songti SC",serif'
    Array.from(text).forEach((v, i) =>
      c.fillText(v, 256 + (vertical ? 0 : i * size), 268 + (vertical ? i * size : 0)),
    )
  })
  const m = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  return mesh(
    p,
    geometry('plane', () => new T.PlaneGeometry()),
    m,
    x,
    y,
    z,
    w,
    h,
    1,
  )
}

// Collapse static timber, roof tiles and furniture into batches. Keep signs and lights live.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const sets = new Map()
  root.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return
    const key = o.geometry.uuid + '-' + (o.material.map?.uuid || '') + o.material.type
    if (!sets.has(key)) sets.set(key, [])
    sets.get(key).push(o)
  })
  for (const objects of sets.values()) {
    if (objects.length < 2) continue
    const m = objects[0].material.clone()
    m.color.set(0xffffff)
    const combined = new T.InstancedMesh(objects[0].geometry, m, objects.length)
    objects.forEach((o, i) => {
      combined.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      combined.setColorAt(i, o.material.color)
      o.removeFromParent()
    })
    root.add(combined)
  }
  return root
}
