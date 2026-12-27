import * as T from './three.js'
import { balloon, grid, voicesFor } from './bubbles.js'

// The theatre batches its set as instanced primitives. Cache spatial bounds
// per batch, keeping each opening between the uprights and moving door leaves.
// A ray against a whole batch would treat the inn as one solid box.
function tree(boxes) {
  const bounds = new T.Box3()
  for (const box of boxes) bounds.union(box)
  if (boxes.length <= 8) return { bounds, boxes }
  const span = bounds.getSize(new T.Vector3())
  const axis = span.x > span.z ? 'x' : 'z'
  boxes.sort((a, b) => a.min[axis] + a.max[axis] - b.min[axis] - b.max[axis])
  const n = boxes.length >> 1
  return { bounds, left: tree(boxes.slice(0, n)), right: tree(boxes.slice(n)) }
}

function scenery(world) {
  const cache = new WeakMap()
  const instance = new T.Matrix4(),
    point = new T.Vector3(),
    ray = new T.Ray()
  let range
  function intersects(box) {
    return (
      box.containsPoint(ray.origin) ||
      (ray.intersectBox(box, point) && ray.origin.distanceToSquared(point) < range)
    )
  }
  function blocked(node) {
    if (!intersects(node.bounds)) return false
    return node.boxes ? node.boxes.some(intersects) : blocked(node.left) || blocked(node.right)
  }
  return (roots) => {
    const sets = []
    function visit(object) {
      if (!object.visible || roots.has(object)) return
      if (object.isMesh && !object.material.transparent && object.material.depthWrite !== false) {
        let record = cache.get(object)
        if (!record || !record.matrix.equals(object.matrixWorld)) {
          const geometry = object.geometry
          if (!geometry.boundingBox) geometry.computeBoundingBox()
          const boxes = []
          for (let i = 0; i < (object.isInstancedMesh ? object.count : 1); i++) {
            if (object.isInstancedMesh) object.getMatrixAt(i, instance)
            else instance.identity()
            const box = geometry.boundingBox.clone().applyMatrix4(instance.premultiply(object.matrixWorld))
            boxes.push(box)
          }
          record = { matrix: object.matrixWorld.clone(), index: boxes.length > 1 ? tree(boxes) : boxes[0] }
          cache.set(object, record)
        }
        sets.push(record.index)
      }
      for (const child of object.children) visit(child)
    }
    visit(world)
    return (from, to) => {
      ray.origin.copy(from)
      ray.direction.subVectors(to, from)
      range = Math.max(0, ray.direction.length() - 0.055) ** 2
      ray.direction.normalize()
      return sets.some((s) => (s.isBox3 ? intersects(s) : blocked(s)))
    }
  }
}

const vec = () => new T.Vector3()
const dot = (a, b) => a.x * b.x + a.z * b.z

function anchors(people, names) {
  return Array.from(people, ([name, p]) => {
    const point = vec().setFromMatrixPosition(p.head.matrixWorld)
    const front = vec().setFromMatrixColumn(p.head.matrixWorld, 2).normalize()
    const root = vec().setFromMatrixPosition(p.root.matrixWorld)
    const size = p.root.scale.y
    return { name, point, front, size, root, active: names.includes(name) }
  })
}

// Compare in screen pixels so the safety margin follows the actual vertical
// FOV, phone crop and zoom. A listener's head or shoulders can hide a speaker.
function project(camera, people, { width, height }, blocked) {
  camera.updateMatrixWorld()
  const out = []
  const focal = height * 0.5 * camera.projectionMatrix.elements[5]
  for (const p of people) {
    const pos = p.point.clone().applyMatrix4(camera.matrixWorldInverse)
    const depth = -pos.z
    if (depth < 0.12 || depth > camera.far) continue
    pos.applyMatrix4(camera.projectionMatrix)
    const x = (pos.x + 1) * width * 0.5,
      y = (1 - pos.y) * height * 0.5
    const r = (0.134 * p.size * focal) / depth
    const inside = x >= r + 5 && x <= width - r - 5 && y >= 1.64 * r + 5 && y <= height - r - 7
    const facing = camera.position.clone().sub(p.point).normalize().dot(p.front)
    out.push({ ...p, x, y, r, depth, inside, facing })
  }
  const ray = new T.Ray(),
    near = vec(),
    edge = vec()
  for (const p of out) {
    if (!p.active || !p.inside) continue
    const face = p.point.clone().addScaledVector(p.front, 0.079 * p.size)
    if (blocked(camera.position, face)) continue
    // A grazing line over a railing can clear the hair and hide the mouth.
    const chin = face.clone()
    chin.y -= 0.083 * p.size
    p.mouthClear = !blocked(camera.position, chin)
    ray.origin.copy(camera.position)
    ray.direction.subVectors(p.point, camera.position).normalize()
    p.clear = !out.some((q) => {
      if (q === p || q.depth > p.depth + 0.05) return false
      // The crown and the tied hair of a very near listener extend well
      // above the head joint. A face-only circle misses this silhouette.
      if (q.r > p.r * 2 && q.y > p.y && Math.hypot(p.x - q.x, p.y - q.y) < p.r + 1.65 * q.r) return true
      if (Math.hypot(p.x - q.x, p.y - q.y) < 0.83 * (p.r + q.r)) return true
      const shoulder = q.point.clone().lerp(q.root, 0.22)
      const dist = ray.distanceSqToSegment(shoulder, q.root, near, edge)
      return (
        dist < (0.21 * q.size) ** 2 &&
        near.distanceToSquared(camera.position) < p.point.distanceToSquared(camera.position)
      )
    })
  }
  return out
}

// Fit the whole group in the actual crop, accounting for the depth of each
// individual. Prefer a lens on their side of the courtyard over a distant
// view through a wall or the laundry hanging across the back of the set.
function ensembleLens(eye, aim, subjects, aspect) {
  const normal = eye.clone().sub(aim).normalize()
  const right = new T.Vector3(normal.z, 0, -normal.x).normalize()
  const up = normal.clone().cross(right)
  let span = 0.26
  for (const p of subjects) {
    const v = p.point.clone().sub(aim)
    const depth = eye.distanceTo(aim) - v.dot(normal) - 0.12
    if (depth < 0.3) return 180
    span = Math.max(
      span,
      (Math.abs(v.dot(right)) + 0.29) / (0.86 * aspect * depth),
      (Math.abs(v.dot(up)) + 0.35) / (0.57 * depth),
    )
  }
  return T.MathUtils.radToDeg(Math.atan(span)) * 2
}

function lookAt(camera, eye, aim, fov) {
  camera.position.copy(eye)
  camera.lookAt(aim)
  camera.fov = fov
  camera.updateProjectionMatrix()
}

// A shot is kept while it works. If it fails, try the same side of the room
// first, then a few reverse angles. A close lens handles confined passages.
function coverage(camera, people, subjects, grid, blocked, previous) {
  const centre = vec()
  for (const p of subjects) centre.add(p.point)
  centre.multiplyScalar(1 / subjects.length)
  const group = subjects.length > 1
  if (group) new T.Box3().setFromPoints(subjects.map((p) => p.point)).getCenter(centre)
  const authored = camera.position.clone().sub(centre)
  const original = project(camera, people, grid, blocked)
  const active = original.filter((p) => p.active && p.clear)
  const good =
    active.length === subjects.length &&
    active.every(
      (p) => p.mouthClear && p.r >= (group ? 4 : 6) && p.r < grid.height * 0.2 && (group || p.facing > -0.04),
    )
  if (good && !previous?.offset) return { heads: original }
  const fov = group ? 51 : 43
  const facing = subjects.reduce((v, p) => v.add(p.front), vec())
  const base = Math.atan2(facing.x, facing.z)
  const aspect = camera.aspect
  const spread = Math.max(...subjects.map((p) => centre.distanceTo(p.point)))
  const distance = group ? Math.max(2.45, spread + 0.15) : 2.24
  const aim = centre.clone()
  aim.y -= group ? 0.06 : 0.08
  let best,
    quality = -Infinity
  function tryView(offset, lens = fov, favor = 0) {
    const eye = centre.clone().add(offset)
    lookAt(camera, eye, aim, lens)
    const heads = project(camera, people, grid, blocked)
    const clear = heads.filter((p) => p.active && p.clear)
    const score =
      clear.length * 100 +
      favor +
      clear.reduce(
        (s, p) => s + Math.max(-1, p.facing) * 3 + Math.min(p.r / 6, 1) * 3 + (p.mouthClear ? 5 : 0),
        0,
      )
    if (score > quality) {
      quality = score
      best = { offset, lens, heads }
    }
    return (
      clear.length === subjects.length &&
      clear.every((p) => p.mouthClear && (group ? p.r >= 4 && p.facing > -0.45 : p.facing > 0.08))
    )
  }
  if (previous?.offset && tryView(previous.offset, previous.lens, 1)) return best
  if (good) return { heads: original, restore: true }
  const angles = [0, -0.53, 0.53, -1.07, 1.07, -1.34, 1.34, -1.57, 1.57, 2.1, -2.1, Math.PI]
  if (group) angles.unshift(0 - base, Math.PI / 2 - base, -Math.PI / 2 - base)
  if (!group && authored.length() > 0.3 && authored.length() < 5 && dot(authored, subjects[0].front) > 0) {
    const a = Math.atan2(authored.x, authored.z)
    angles.unshift(a - base)
  }
  outer: for (const factor of group ? [1, 1.55, 2.3, 3.5] : [1, 0.65, 0.44, 0.31]) {
    for (const delta of angles) {
      const angle = base + delta,
        d = distance * factor
      const y = d * (group ? (factor === 1 ? 0.36 : 0.7) : Math.max(0.14, subjects[0].front.y * 1.6))
      const offset = new T.Vector3(Math.sin(angle) * d, y, Math.cos(angle) * d)
      const lens = group ? ensembleLens(centre.clone().add(offset), aim, subjects, aspect) : fov
      if (lens > 121) continue
      if (tryView(offset, lens)) break outer
    }
  }
  if (active.length > best.heads.filter((p) => p.active && p.clear).length)
    return { heads: original, restore: true }
  lookAt(camera, centre.add(best.offset), aim, best.lens)
  camera.updateMatrixWorld()
  return best
}

export function speakerView(world) {
  const obstacles = scenery(world)
  let previous
  return {
    reset() {
      previous = undefined
    },
    frame(camera, visible, cue, speakers, t, items = []) {
      const names = voicesFor(cue, speakers)
      const size = grid(camera.aspect)
      world.updateMatrixWorld(true)
      const people = anchors(visible, names)
      const subjects = people.filter((p) => p.active)
      const key = names.join('、')
      const last =
        previous &&
        previous.key === key &&
        t >= previous.t &&
        t - previous.t < 0.35 &&
        previous.width === size.width
          ? previous
          : null
      const initial = camera.clone()
      const result = subjects.length
        ? coverage(
            camera,
            people,
            subjects,
            size,
            obstacles(new Set(Array.from(visible.values(), (p) => p.root))),
            last,
          )
        : { heads: [] }
      if (result.restore) camera.copy(initial)
      const props = items
        .filter((i) => i.kind === 'note' || i.kind === 'sword')
        .map((item) => {
          const { x, y } = new T.Vector3(...item.position).project(camera)
          return { x: ((1 + x) * size.width) / 2, y: ((1 - y) * size.height) / 2, r: 17 }
        })
      const plan = balloon(cue, result.heads, size.width, size.height, last?.plan, props)
      previous = { key, t, offset: result.offset, lens: result.lens, plan, width: size.width }
      return { ...size, plan, heads: result.heads, names, adjusted: !!result.offset }
    },
  }
}
