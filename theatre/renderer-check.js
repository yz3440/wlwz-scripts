// Small deterministic WebGL experiment against the same two shaders as the theatre.
import * as T from './three.js'
import { consolePipeline } from './psx.js'
import { printMaterial } from './cinema.js'

const renderer = new T.WebGLRenderer({ antialias: false })
const target = new T.WebGLRenderTarget(64, 64, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })
const camera = new T.PerspectiveCamera(90, 1, 0.01, 12)
const scene = new T.Scene()
scene.fog = new T.FogExp2(0, 0)
scene.add(new T.HemisphereLight(), new T.DirectionalLight(), new T.DirectionalLight())
for (let i = 0; i < 5; i++) scene.add(new T.PointLight(0, 0, 1))
const tex = new T.DataTexture(new Uint8Array([210, 64, 24, 255, 31, 149, 221, 255]), 2, 1)
tex.needsUpdate = true
const geometry = new T.BufferGeometry()
geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 0], 2))
const tri = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }))
scene.add(tri)
function render(obj, cam) {
  renderer.setRenderTarget(target)
  renderer.render(obj, cam)
  const data = new Uint8Array(64 * 64 * 4)
  renderer.readRenderTargetPixels(target, 0, 0, 64, 64, data)
  return data
}
function sample(dx) {
  // Projected corners at (4,4), (60,4), (4,60). Second corner is four times as far.
  const positions = [
    [4, 4, 1],
    [60, 4, 4],
    [4, 60, 1],
  ].flatMap(([x, y, z]) => [((x + dx) / 32 - 1) * z, (1 - (y + 0.25) / 32) * z, -z])
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  return render(scene, camera)
}
const canvases = document.querySelectorAll('canvas')
function display(canvas, bytes) {
  const c = canvas.getContext('2d')
  for (let i = 0; i < 64; i++) {
    const row = new Uint8ClampedArray(bytes.buffer, i * 256, 256)
    c.putImageData(new ImageData(row, 64, 1), 0, 63 - i)
  }
}
const normal = sample(0.22)
const pipeline = consolePipeline(scene)
pipeline.update(64, 64, false)
const a = sample(0.22),
  b = sample(0.78),
  c = sample(1.22)
display(canvases[0], normal)
display(canvases[1], a)
const pixel = 4 * ((63 - 10) * 64 + 36)
const checks = [
  [
    'affine interpolation selects the far texel',
    normal[pixel] > normal[pixel + 2] && a[pixel] < a[pixel + 2],
  ],
  ['subpixel displacement holds the same coverage', a.every((v, i) => b[i] === v)],
  ['one pixel crosses the grid', a.some((v, i) => c[i] !== v)],
  ['point sampling has no intermediate colours', new Set(a.filter((_, i) => i % 4 === 0)).size === 3],
]
// A constant near mid-grey makes negative and positive dither offsets visible.
const post = new T.Scene()
const grey = new T.DataTexture(new Uint8Array(64 * 64 * 4).fill(56), 64, 64)
grey.needsUpdate = true
post.add(new T.Mesh(new T.PlaneGeometry(2, 2), printMaterial({ texture: grey })))
const out = render(post, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1))
const offsets = [-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2]
const level = Math.round((56 / 255) ** (1 / 2.2) * 255)
checks.push([
  'signed 4 × 4 offsets before RGB555 truncation',
  offsets.every((d, i) => {
    const expected = Math.round((Math.floor((level + d) / 8) * 255) / 31)
    return Math.abs(out[((63 - (i >> 2)) * 64 + (i % 4)) * 4] - expected) <= 1
  }),
])
const result = document.querySelector('#results')
result.textContent = checks.map(([label, ok]) => (ok ? 'PASS  ' : 'FAIL  ') + label).join('\n')
result.dataset.pass = checks.every(([, ok]) => ok)
