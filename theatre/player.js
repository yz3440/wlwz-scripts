import { lensFor } from './blocking.js'
import { connectMixer } from './mixer.js'
import { dialogueEffect } from './dialogue.js'
import { bookmark, remember, clock as time } from './library.js'
import { challenge } from './challenge.js'
import { secondProps } from './props.js'
import { propDepartment } from './objects.js'
import { consolePipeline } from './psx.js'
import { frameFace, printMaterial, paintSubtitle } from './cinema.js'
import { captionModes, captionNames, captionPreference, paintBubble } from './bubbles.js'
import { speakerView } from './speaker-view.js'
import * as T from './three.js'
import { group, box, cyl, pi, batch } from './model.js'
import { buildSet } from './set.js'
import { actor, preload } from './actors.js'
import { block } from './stage.js'

import { perform } from './motion.js'
import { lettering, select, menuKeys } from './menu.js'

const $ = (s) => document.querySelector(s)
const stage = $('main')
let title = true
const inspecting =
  ['127.0.0.1', 'localhost'].includes(location.hostname) &&
  new URLSearchParams(location.search).has('inspect')
const ep = Number(new URLSearchParams(location.search).get('ep'))
const episode = await (await fetch('episode-' + ep + '.json')).json()
const [chapter, first, second] = episode.title.split(/\s+/)
document.title = '同福客栈 · ' + episode.title
lettering($('#logo'), '同福印')
$('#episodeHeading b').textContent = chapter
$('.brand p').replaceChildren(first, document.createElement('br'), second)
$('#part').textContent = chapter + ' · 选择场次'
$('#browse').onclick = () => location.assign('/?from=' + ep + location.hash)
const { start, end, scenes } = episode
await preload(episode.faces)
// Hold a close shot across adjacent cards of a longer speaking turn.
const portraits = new Set()
for (const scene of scenes) {
  let nextCut = scene.start + 4
  for (let i = 0; i < scene.cues.length; ) {
    const first = scene.cues[i]
    let last = i
    while (scene.cues[last + 1]?.id === first.id && scene.cues[last + 1].start - scene.cues[last].end < 0.65)
      last++
    if (
      first.start >= nextCut &&
      scene.cues[last].end - first.start >= 2.15 &&
      !first.speaker.includes('、') &&
      first.speaker !== '众人'
    ) {
      for (let k = i; k <= last; k++) portraits.add(scene.cues[k])
      nextCut = scene.cues[last].end + 8
    }
    i = last + 1
  }
}
const screen = $('#screen'),
  seek = $('#seek'),
  status = $('#status'),
  dialog = $('#picker'),
  settings = $('#settings')
const ctx = screen.getContext('webgl2', { antialias: false })
if (!ctx) {
  status.textContent = '需要开启 WebGL 2 才能播放'
  throw Error('WebGL2 unavailable')
}
const renderer = new T.WebGLRenderer({ canvas: screen, context: ctx })
const world = new T.Scene()
world.background = new T.Color()
world.fog = new T.FogExp2(0x29233b, 0.034)
const changeSet = buildSet(world, ep > 2)
const perspective = new T.PerspectiveCamera(42, 1, 0.041, 100)
const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
const actors = group(world)
const conversation = speakerView(world)
const bubble = $('#bubble')
const people = new Map()
const burst = group(actors)
for (let j = 0; j < 12; j++) {
  const ray = group(burst)
  ray.rotation.z = (j * pi) / 6
  box(ray, j % 2 ? 0xffcb43 : 0xfff4a2, 0, 0.39, 0, 0.033, j % 2 ? 0.36 : 0.57, 0.01, 'lit')
}
batch(burst)
const prop = group(actors)
for (let j of [-1, 1]) {
  box(prop, 0x512517, j * 0.38, 0, 0, 0.04, 0.06, 0.45)
  box(prop, 0x512517, 0, 0, j * 0.21, 0.76, 0.06, 0.04)
}
for (let i = -5; i <= 5; i++) {
  box(prop, 0xf2b85d, i * 0.064, 0, 0, 0.014, 0.02, 0.4)
  for (let j = -2; j <= 2; j++) cyl(prop, 0x482118, i * 0.064, 0, 0.06 * j, 0.028, 0.044).rotation.x = pi / 2
}
batch(prop)
const dress = ep === 2 ? secondProps(actors) : ep > 2 ? propDepartment(actors, scenes) : null
const pipeline = consolePipeline(world)
const target = new T.WebGLRenderTarget(1, 1, { magFilter: T.NearestFilter, minFilter: T.NearestFilter })
const post = new T.Scene(),
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const print = printMaterial(target)
post.add(new T.Mesh(new T.PlaneGeometry(2, 2), print))
// A review link can cue a beat without changing the saved position until playback.
// An absent query parameter must not override the bookmark of a recording starting at zero.
const reviewTime = new URLSearchParams(location.search).get('at')?.trim()
const requestedTime = /^\d+(?:\.\d+)?$/.test(reviewTime) ? Number(reviewTime) : NaN
let t = requestedTime >= start && requestedTime < end ? requestedTime : bookmark(episode),
  sc = scenes[0],
  playing = false,
  prevTick = 0,
  rate = 1,
  captions = captionPreference(location.search, () => localStorage),
  moving = true
let view = 'stage',
  yaw = 0,
  tilt = 0,
  zoom = 1,
  dirty = true,
  aspect = 1,
  drag = null
const original = new Audio(),
  dubbed = new Audio()
const enableDialogue = dialogueEffect(dubbed)
let audio = original
const dub = $('#dub')
$('#edition').hidden = !!episode.audio || !episode.dub
if (episode.dub) {
  dubbed.preload = 'none'
  if (episode.audio) dubbed.src = episode.dub
}
function chooseTrack(useDub) {
  const muted = audio.muted
  audio.pause()
  audio = useDub ? dubbed : original
  audio.muted = muted
  audio.playbackRate = rate
  dub.ariaPressed = useDub
  dub.textContent = useDub ? '合成配音' : '原声'
  dub.title = useDub ? '切换至原声' : episode.fullDub ? '切换至合成配音' : '试听第一场合成配音'
  if (audio.readyState) audio.currentTime = useDub ? t - start : t
  if (playing) toggle(true)
  dirty = true
}
dub.onclick = () => chooseTrack(audio !== dubbed)
dubbed.onloadedmetadata = () => {
  if (audio === dubbed) dubbed.currentTime = t - start
}
dubbed.onended = () => {
  if (audio === dubbed) {
    if (repeatLine) {
      jump(repeatLine.from, true)
      playAudio()
    } else if (episode.fullDub) {
      t = end
      toggle(false)
    } else {
      t = scenes[1].start
      chooseTrack(false)
    }
  }
}
dubbed.onerror = () => {
  episode.dub = false
  if (audio === dubbed) {
    if (canOriginal) chooseTrack(false)
    else silent()
  }
}
const canOriginal = !!episode.audio && !!original.canPlayType('audio/webm; codecs="opus"')
let hasAudio = canOriginal || !!episode.dub
function silent() {
  hasAudio = false
  $('#sound').textContent = '无声'
  $('#sound').disabled = true
  $('#sound').title = '未载入音轨'
}
audio.onerror = silent
if (hasAudio) {
  original.preload = 'none'
  if (canOriginal) original.src = episode.audio
  original.onloadedmetadata = () => {
    if (audio === original) original.currentTime = t
  }
  chooseTrack(!!episode.dub)
} else silent()
const game = challenge(episode, chapter, {
  save: () => ({ t, title, yaw, tilt, zoom, track: audio, moving }),
  play(at) {
    moving = true
    reset()
    jump(at)
    toggle(true)
  },
  freeze(at) {
    toggle(false)
    jump(at)
  },
  restore(saved) {
    title = saved.title
    jump(saved.t)
    toggle(false)
    if (saved.track !== audio && episode.dub) chooseTrack(saved.track === dubbed)
    // Select the original scene before restoring a manually positioned camera.
    sc = scenes.findLast((s) => s.start <= t)
    ;({ yaw, tilt, zoom, moving } = saved)
  },
})
function savePosition() {
  if (!game.active && !title) remember(episode, t)
}
window.addEventListener('pagehide', savePosition)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) savePosition()
})
// The public asset host may ignore byte ranges. Load one MP3 after the
// first play gesture and seek in a local Blob for every scene and quiz.
const buffer = $('#buffer')
let pending
async function playAudio() {
  if (audio === dubbed) enableDialogue()
  if (!audio.src) {
    buffer.hidden = false
    buffer.disabled = true
    buffer.textContent = '正在载入本回配音…'
    try {
      pending ??= fetch(episode.dub).then((response) => {
        if (!response.ok) throw Error('Audio ' + response.status)
        return response.blob()
      })
      const blob = await pending
      if (!playing || dubbed.src) return
      dubbed.src = URL.createObjectURL(blob)
      dubbed.currentTime = t - start
    } catch {
      pending = null
      buffer.disabled = false
      buffer.textContent = '配音载入失败　点击重试'
      return
    }
  }
  buffer.hidden = true
  try {
    await audio.play()
  } catch (e) {
    if (e.name === 'NotAllowedError') {
      buffer.hidden = buffer.disabled = false
      buffer.textContent = '点击播放配音'
    } else if (e.name !== 'AbortError') silent()
  }
}
buffer.onclick = playAudio
let repeatLine
connectMixer({
  state: () => ({
    playing,
    muted: audio.muted,
    original: audio !== dubbed,
    loop: !!repeatLine,
    canLoop: !!episode.jaws?.length,
    game: game.active,
    map: view !== 'stage',
  }),
  play: () => toggle(!playing),
  stopLoop: () => {
    repeatLine = null
  },
  loop() {
    if (repeatLine) {
      repeatLine = null
      return
    }
    const line =
      episode.jaws.find((r) => r.jaw.length && r.start + r.jaw.length * 0.04 > t) ??
      episode.jaws.findLast((r) => r.jaw.length)
    if (!line) return
    jump(line.start)
    repeatLine = { from: line.start, to: Math.min(end, line.start + line.jaw.length * 0.04) }
    if (!playing) toggle(true)
  },
})
function toggle(on) {
  if (!on) repeatLine = null
  if (!on && playing) savePosition()
  if (on && t >= end) jump(start)
  if (on) title = false
  playing = on
  showControls()
  prevTick = performance.now()
  if (on && hasAudio) playAudio()
  else {
    buffer.hidden = true
    audio.pause()
  }
  $('#play').textContent = title ? '开始演出' : '继续演出'
  if (!on) select($('#play'))
  dirty = true
}
function jump(v, looping = false) {
  conversation.reset()
  if (!looping) repeatLine = null
  t = Math.min(end, Math.max(start, v))
  if (!episode.fullDub && t >= scenes[1].start && audio === dubbed) chooseTrack(false)
  if (hasAudio && audio.readyState > 0) audio.currentTime = audio === dubbed ? t - start : t
  dirty = true
}
function reset() {
  yaw = tilt = 0
  zoom = 1
  dirty = true
}
function mode(v) {
  view = v
  resize()
  showControls()
  reset()
  $('#plan').hidden = v === 'stage'

  $('#ground').ariaPressed = v === 'plan'
  $('#upper').ariaPressed = v === 'upper'

  $('#labels').replaceChildren()
  if (v === 'stage') return
  const labels =
    v === 'plan'
      ? [
          ['大堂', 0, 1.89, 4],
          ['厨房', -3, -9, 32],
          ['后院', 6, -15, 36],
          ['男寝', -3, -17],
          ['女寝', 16, -10],
          ['怡红楼', 16, 1],
          ['门口', 10, 1, 1],
          ['过道', 10, -5, 30],
        ]
      : ep > 2
        ? [
            ['佟寝', -4.3, -7.3],
            ['客房', -3.3, -13.2],
            ['回廊', -0.5, -5.5],
            ['楼梯', -3.3, -2.7],
            ['屋顶', 0, 0],
          ]
        : [
            ['佟寝', -3, -7, 34],
            ['客房', -3, -13, 21],
            ['客房', -3, -18],
            ['屋顶', 0, 0, 5],
          ]
  for (const [label, x, z, original] of labels) {
    const n =
      ep === 1
        ? original
        : ep === 2
          ? { 大堂: 9, 后院: 2, 女寝: 4, 门口: 19 }[label]
          : scenes.find(
              (s) => s.place === label || (label === '门口' && ['客栈外', '客栈门口'].includes(s.place)),
            )?.n
    const b = document.createElement('button')
    b.textContent = label
    b.point = new T.Vector3(x, v === 'plan' ? 1 : 4, z)
    if (n) {
      b.title = '跳到第 ' + n + ' 场'
      b.onclick = () => {
        mode('stage')
        jump(ep === 2 && label === '门口' ? 2455 : scenes.find((s) => s.n === n).start)
        toggle(true)
      }
    } else {
      b.disabled = true
      b.style.pointerEvents = 'none'
    }
    $('#labels').append(b)
  }
}

let hideTimer
function showControls() {
  stage.classList.toggle('title', title)
  stage.classList.toggle('running', playing)
  stage.classList.toggle('mapping', view !== 'stage')
  $('#pause').hidden = !playing || view !== 'stage'
  clearTimeout(hideTimer)
  stage.classList.remove('watching')
  if (playing && view === 'stage') hideTimer = setTimeout(() => stage.classList.add('watching'), 1600)
}
window.addEventListener('pointermove', showControls)
window.addEventListener('keydown', showControls)
function changeFormat() {
  location.hash = location.hash === '#portrait' ? 'wide' : 'portrait'
}
$('#portrait').onclick = changeFormat
window.addEventListener('hashchange', () => {
  reset()
  resize()
})
function resize() {
  conversation.reset()
  const vertical = location.hash === '#portrait' && view === 'stage'
  stage.classList.toggle('vertical', vertical)
  $('#portrait').hidden = view !== 'stage'
  $('#portrait').textContent = vertical ? '竖屏' : '横屏'
  $('#portrait').ariaPressed = vertical
  const w = stage.clientWidth,
    h = stage.clientHeight
  aspect = w / h
  const scale = view === 'stage' ? Math.min(240 / h, 512 / w) : Math.min(1, 720 / w, 384 / h)
  renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
  target.setSize(screen.width, screen.height)
  dirty = true
}
window.onresize = resize
resize()
function render(measure = false) {
  const next = scenes.findLast((s) => t >= s.start)
  if (next !== sc && view === 'stage') reset()
  sc = next
  dub.hidden = !(
    hasAudio &&
    canOriginal &&
    episode.dub &&
    (episode.fullDub || sc.n === 1) &&
    view === 'stage'
  )
  const map = view !== 'stage'
  const splash = title && !map
  const shot = block(sc, t)
  const bubbleMode = captionModes[captions] === 'bubble' && !game.active && !splash && !map
  let bubbleFrame
  const place = splash && ep > 2 ? '大堂' : (shot.place ?? sc.place)
  changeSet({ ...sc, place, time: splash ? '夜' : sc.time }, view, shot.props?.door, shot.props?.guestDoor)
  const { cast, speakers, talking, cue, eye, aim, fov, abacus, impact } = shot
  burst.visible = impact >= 0 && impact < 0.32
  if (burst.visible) {
    burst.position.set(cast.郭芙蓉.x - 0.31, 1.23, cast.郭芙蓉.z + 0.33)
    burst.scale.setScalar(Math.sin((impact / 0.32) * pi) ** 0.5)
    burst.rotation.z = impact * 2
  }
  const director = moving && view === 'stage' && !drag && yaw === 0 && tilt === 0 && zoom === 1
  actors.visible = !map && !splash
  for (const p of people.values()) p.root.visible = false
  prop.visible = !!abacus
  if (abacus) {
    prop.position.set(...abacus)
    prop.rotation.z = sc.n === 2 ? 0.18 * Math.sin(t * 8) : 0
  }
  const speaker = cast[speakers[0]]
  const lineAudio = audio === dubbed && episode.fullDub ? episode.jaws.findLast((r) => r.start <= t) : null
  let lead
  const visibleActors = new Map()
  for (const [name, mark] of Object.entries(cast)) {
    const outfit = mark.outfit ?? (name === '郭芙蓉' && sc.n >= 27 ? 'maid' : null)
    const key = ep > 2 ? name + ':' + outfit : (outfit ?? name)
    if (!people.has(key)) {
      const p = actor(actors, name, outfit)
      pipeline.install(p.root)
      people.set(key, p)
    }
    const p = people.get(key)
    visibleActors.set(name, p)
    if (shot.focus ? name === shot.focus : mark === speaker) lead = p
    p.root.visible = true
    p.root.position.set(mark.x, mark.y, mark.z)
    const active = speakers.includes(name),
      talk = active && talking && !mark.freeze
    const act = perform(sc, shot, t, name)
    p.turn = act.turn
    p.root.rotation.y = act.yaw
    const jaw =
      lineAudio && (lineAudio.speaker === '众人' ? active : lineAudio.speaker.split('、').includes(name))
        ? (lineAudio.jaw[Math.floor((t - lineAudio.start) * 25)] ?? 0) / 15
        : lineAudio
          ? 0
          : undefined
    p.pose(t, {
      talk,
      aperture: mark.freeze ? 0 : jaw,
      ...mark,
      ...act,
    })
  }
  dress?.(shot, t, visibleActors)
  let camera = perspective
  let close = false
  print.uniforms.plan.value = map

  if (map) {
    camera = ortho
    const upperPlan = view === 'upper' && ep > 2
    const size = ((view === 'plan' ? 23 : upperPlan ? 12.7 : 22) * Math.max(1, 0.85 / aspect)) / zoom
    const center =
      view === 'plan'
        ? new T.Vector3(5.9, 0, -5.4)
        : upperPlan
          ? new T.Vector3(-2, 3, -9)
          : new T.Vector3(4.7, 3, -6)
    camera.left = -size * aspect
    camera.right = size * aspect
    camera.top = size
    camera.bottom = -size
    camera.position.setFromSphericalCoords(68, Math.max(0.015, Math.min(1.4, 0.37 + tilt)), yaw).add(center)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    for (const b of $('#labels').children) {
      const pos = b.point.clone().project(camera)
      b.style.left = (pos.x + 1) * 50 + '%'
      b.style.top = (1 - pos.y) * 50 + '%'
    }
  } else {
    const look = new T.Vector3(...aim),
      pos = new T.Vector3(...eye)
    const elapsed = t - sc.start
    let lens = fov
    const answer = sc.n === 29 && ((t >= 1489.92 && t < 1490.85) || (t >= 1496 && t < 1497.66))
    if (splash) {
      pos.set(12.71, 1.23, 3.42)
      look.set(7.6, 2.14, aspect < 1.1 ? 0.6 : Math.min(3.42, 0.65 + aspect * 1.24))
      lens = 54
    } else if (director && answer) {
      lead = people.get('maid')
      close = true
      lens = frameFace(pos, look, lead, t, false, aspect < 1.1) - 7
    } else if (director && ep === 2 && shot.focus && lead) {
      close = true
      if (cast[shot.focus].bed) {
        lead.head.getWorldPosition(look)
        const roll = 1.25 * cast[shot.focus].recline
        pos.copy(look).add(new T.Vector3(-0.38, 0.04 + 0.92 * Math.sin(roll), 0.92 * Math.cos(roll)))
        look.y -= 0.062
        lens = 34
      } else lens = frameFace(pos, look, lead, t, false, aspect < 1.1)
    } else if (director && !shot.wide) {
      const closeup =
        ep === 1 && elapsed > 7 && Math.floor(elapsed / 6) % 3 !== 0 && speaker && ![2, 28, 37].includes(sc.n)
      if (!(sc.n === 25 && t >= 1042.76 && t < 1052.24) && closeup && ![21, 22, 23, 34].includes(sc.n)) {
        const distance = pos.distanceTo(new T.Vector3(speaker.x, speaker.y + 1.25, speaker.z))
        if (distance > 1.8 && distance < 7.5) {
          look.lerp(new T.Vector3(speaker.x, speaker.y + 1.2, speaker.z), sc.place === '大堂' ? 0.6 : 0.31)
          lens *= 0.73
        }
      }
      if (
        sc.n > 1 &&
        speaker &&
        portraits.has(cue) &&
        t < cue.end + 0.4 &&
        t >= cue.start &&
        !speaker.bed &&
        !speaker.sit &&
        !speaker.crouch &&
        !speaker.walk &&
        !speaker.hit &&
        !speaker.freeze &&
        !speaker.point &&
        speaker.face === undefined &&
        ![20, 22, 28, 33, 34].includes(sc.n) &&
        !abacus &&
        aspect > 0.5
      ) {
        const portraitEye = new T.Vector3()
        const portraitAim = new T.Vector3()
        const portraitLens = frameFace(portraitEye, portraitAim, lead, t, false, aspect < 1.1)
        const ray = new T.Line3(portraitAim, portraitEye)
        close = Object.values(cast).every((mark) => {
          if (mark === speaker) return true
          const point = new T.Vector3(mark.x, portraitAim.y, mark.z)
          return ray.closestPointToPoint(point, true, new T.Vector3()).distanceTo(point) > 0.42
        })
        if (close) {
          look.copy(portraitAim)
          pos.copy(portraitEye)
          lens = portraitLens
        }
      }
      if (sc.n === 1 && lead) {
        close = true
        lens = frameFace(pos, look, lead, t, true, aspect < 1.1)
      }
      if (!close) {
        pos.x += Math.sin(elapsed * 0.41) * 0.115
        look.y += 0.034 * Math.sin(elapsed * 0.64)
      }
    } else {
      const offset = new T.Spherical().setFromVector3(pos.sub(look))
      offset.theta += yaw
      offset.phi = Math.max(0.12, Math.min(1.63, offset.phi - tilt))
      pos.setFromSpherical(offset).add(look)
    }
    // On a narrow screen keep the active speaker inside the cropped shot.
    if (
      !splash &&
      !shot.camera &&
      !close &&
      aspect < 1.1 &&
      speaker &&
      director &&
      (ep === 2 || (sc.n !== 1 && sc.n !== 3)) &&
      !answer
    ) {
      look.lerp(new T.Vector3(speaker.x, speaker.bed ? 1.23 : speaker.y + 1.13, speaker.z), 0.82)
    }
    // Make room for the choices below a frozen close-up.
    const answering = game.active && !game.watching
    perspective.zoom = answering && close ? 0.88 : 1
    if (answering) {
      const offset = (close ? 0.2 : 0.09) * Math.min(1, aspect)
      perspective.setViewOffset(aspect, 1, 0, offset, aspect, 1)
    } else if (perspective.view?.enabled) perspective.clearViewOffset()
    perspective.aspect = aspect
    perspective.fov = lensFor(lens / zoom, aspect, close)
    camera.position.copy(pos)
    camera.lookAt(look)
    camera.updateProjectionMatrix()
    if (bubbleMode && cue && t >= cue.start && t < cue.end + 0.55) {
      bubbleFrame = conversation.frame(
        camera,
        visibleActors,
        cue,
        speakers,
        t,
        ep >= 7 ? shot.props.items : [],
      )
    } else conversation.reset()
    if (measure) return bubbleFrame
    if (inspecting) {
      const coords = (v) =>
        v
          .toArray()
          .map((n) => n.toFixed(2))
          .join(', ')
      stage.dataset.lens =
        coords(camera.position) + ' → ' + coords(look) + '　' + perspective.fov.toFixed(2) + '°'
    }
  }
  pipeline.update(screen.width, screen.height, map)
  renderer.setRenderTarget(target)
  renderer.render(world, camera)
  renderer.setRenderTarget(null)
  renderer.render(post, flat)
  $('#scene').textContent =
    String(sc.n).padStart(2, '0') + ' / ' + scenes.at(-1).n + '　' + sc.place + ' · ' + sc.time
  // Bridge short pauses in the window so the nameplate doesn't flicker.
  // Acting, audio, and the optional cinema captions keep the precise cue times.
  const windowed = captions === 0 || game.active
  const visible =
    !splash &&
    !map &&
    (playing || inspecting) &&
    (game.active ? game.watching : captionModes[captions] !== 'off')
  const hold = windowed && cue && t >= cue.end && t < cue.end + 0.85 && !game.watching
  const line = talking || hold ? cue : null
  const card =
    ep > 2 && sc.place === '过场'
      ? Array.from(sc.time || '').join(' ')
      : sc.n === 28
        ? '点 穴 记'
        : ep === 2 && sc.n === 10
          ? '捉 贼 记'
          : ''
  const text = line?.text ?? card
  const speakerName = line?.speaker ?? ''
  const sub = $('#subpixels')
  $('#dialogue').hidden = !visible || !windowed || !speakerName
  if ($('#speaker').textContent !== speakerName) $('#speaker').textContent = speakerName
  if ($('#caption').textContent !== text) $('#caption').textContent = text
  bubble.hidden = !(visible && bubbleFrame && talking && line)
  if (!bubble.hidden) {
    bubble.setAttribute('aria-label', speakerName + '：' + text)
    const { plan, width, height } = bubbleFrame
    paintBubble(bubble, plan, width, height)
    if (inspecting) bubble.dataset.layout = JSON.stringify(plan)
  }
  sub.hidden = !visible || !text || (windowed && !!speakerName) || !bubble.hidden
  if (!sub.hidden) paintSubtitle(sub, text, aspect)
  if (!playing) {
    const resume = t > start && t < end
    $('#restart').hidden = !title || !resume
    $('#play').textContent =
      t >= end ? '重新演出' : !title ? '继续演出' : resume ? '继续演出　' + time(t - start) : '开始演出'
  }
  seek.style.setProperty('--t', (100 * (t - start)) / (end - start) + '%')
  seek.value = t

  $('time').textContent = time(t) + ' / ' + time(end)
  $('#prev').disabled = sc === scenes[0] && t <= start
  $('#next').disabled = sc === scenes.at(-1)
  status.hidden = true
  dirty = false
}

seek.min = start
seek.max = end
seek.oninput = () => jump(+seek.value)
for (const s of scenes) {
  const mark = document.createElement('i')
  mark.style.left = (100 * (s.start - start)) / (end - start) + '%'
  $('#marks').append(mark)
  const b = document.createElement('button')
  b.innerHTML =
    '<small>' + String(s.n).padStart(2, '0') + '</small><span></span><small>' + time(s.start) + '</small>'
  b.querySelector('span').textContent = s.place + ' · ' + s.time
  b.onclick = () => {
    dialog.close()
    mode('stage')
    jump(s.start)
    toggle(true)
  }
  $('#chapters').append(b)
}
$('#list').onclick = () => {
  dialog.showModal()
  for (const b of $('#chapters').children) b.classList.remove('current')
  const here = $('#chapters').children[scenes.indexOf(sc)]
  here.classList.add('current')
  select(here)
  here.focus()
  here.scrollIntoView({ block: 'center' })
}
$('#close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
$('#config').onclick = () => {
  settings.showModal()
  settings.querySelector('.choices button:not([hidden]):not([disabled])').focus()
}
$('#done').onclick = () => settings.close()
$('#home').onclick = () => {
  savePosition()
  title = true
  reset()
  toggle(false)
  $('#play').focus()
}
$('#pause').onclick = () => toggle(false)
$('#back').onclick = () => mode('stage')
$('#play').onclick = () => toggle(!playing)
$('#restart').onclick = () => {
  jump(start)
  toggle(true)
}
$('#next').onclick = () => jump(scenes[scenes.indexOf(sc) + 1]?.start ?? end)
$('#prev').onclick = () => jump(scenes[scenes.indexOf(sc) - 1]?.start ?? start)
$('#map').onclick = () => mode(view === 'stage' ? 'plan' : 'stage')
$('#ground').onclick = () => mode('plan')
$('#upper').onclick = () => mode('upper')
$('#reset').onclick = reset
$('#camera').onclick = () => {
  moving = !moving
  reset()
  $('#camera').textContent = moving ? '运镜' : '定机'
}
$('#sound').onclick = () => {
  audio.muted = !audio.muted
  $('#sound').textContent = audio.muted ? '关' : '开'
  $('#sound').ariaLabel = audio.muted ? '恢复声音' : '静音'
}
$('#cc').textContent = captionNames[captions]
$('#cc').onclick = () => {
  captions = (captions + 1) % captionModes.length
  $('#cc').textContent = captionNames[captions]
  try {
    localStorage.setItem('tongfu:cc', captionModes[captions])
  } catch {
    /* optional */
  }
  const url = new URL(location.href)
  if (url.searchParams.has('cc')) {
    url.searchParams.delete('cc')
    history.replaceState(history.state, '', url)
  }
  conversation.reset()
  dirty = true
}
$('#speed').onclick = () => {
  const speeds = [0.75, 1, 1.25, 1.5, 2]
  rate = speeds[(speeds.indexOf(rate) + 1) % speeds.length]
  audio.playbackRate = rate
  $('#speed').textContent = rate + '×'
}
$('#full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
screen.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY, yaw, tilt]
  screen.setPointerCapture(e.pointerId)
}
screen.onpointermove = (e) => {
  if (!drag) return
  yaw = drag[2] - (e.clientX - drag[0]) * 0.007
  tilt = drag[3] + (e.clientY - drag[1]) * 0.005
  dirty = true
}
screen.onpointerup = (e) => {
  if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4 && view === 'stage') toggle(!playing)
  drag = null
  dirty = true
}
screen.onpointercancel = () => {
  drag = null
}
screen.onwheel = (e) => {
  zoom = Math.min(3, Math.max(0.69, zoom * Math.exp(-e.deltaY * 0.001)))
  dirty = true
}
screen.ondblclick = reset
window.onkeydown = (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const modal = $('dialog[open]')
  if (modal) {
    menuKeys(e, modal.querySelector('.choices'))
    return
  }
  if (game.active) return game.key(e)
  if (view !== 'stage') {
    if (e.key === 'Escape') mode('stage')
    if (e.key === 'r') reset()
    if (e.key === 'ArrowLeft') mode('plan')
    if (e.key === 'ArrowRight') mode('upper')
    return
  }
  if (title && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    const active = $('nav .chosen')
    const buttons = [...document.querySelectorAll('nav button:not([hidden])')]
    const index = buttons.indexOf(active)
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]
    const pairs = [
      ['list', 'games'],
      ['map', 'config'],
    ]
    const row = pairs.findIndex((ids) => ids.includes(active?.id))
    let target = buttons[(index + step + buttons.length) % buttons.length]
    if (row >= 0) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        target = $('#' + pairs[row].find((id) => id !== active.id))
      else if (pairs[row + step]) target = $('#' + pairs[row + step][pairs[row].indexOf(active.id)])
      else target = step === 1 ? $('#browse') : $('#restart').hidden ? $('#play') : $('#restart')
    } else if (active?.id === 'browse' && e.key === 'ArrowUp') target = $('#map')
    target.focus()
    e.preventDefault()
    return
  }
  if (!playing && menuKeys(e, $('nav'))) return
  if (e.key === 'Escape') {
    if (!title) toggle(!playing)
    else $('#browse').click()
    return
  }
  if (title && e.key.startsWith('Arrow')) return

  if (e.code === 'Space') {
    e.preventDefault()
    toggle(!playing)
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    jump(t + (e.key === 'ArrowLeft' ? -5 : 5))
  }

  if (e.key === 'r') reset()
  if (e.code === 'KeyP' && view === 'stage') changeFormat()
}
// Loopback review renders the real stage at an exact recording time without starting audio.
if (inspecting) {
  // Use real poses and set transforms without presenting every frame on the GPU.
  window.measureBubble = (at, reset = false) => {
    if (reset) conversation.reset()
    t = at
    return render(true)
  }
  window.reviewBubble = (at) => {
    t = at
    render()
  }
  title = false
  stage.classList.remove('title')
  stage.classList.add('running', 'watching')
  seek.oninput = () => {
    jump(+seek.value)
    render()
    stage.dataset.frame = String(t)
  }
  seek.oninput()
}
function tick(now) {
  if (playing && now - prevTick >= 1000 / 25) {
    if (!hasAudio) t = Math.min(end, t + ((now - prevTick) * rate) / 1000)
    else if (audio.readyState && !audio.seeking)
      t = Math.max(start, audio.currentTime + (audio === dubbed ? start : 0))
    prevTick = now
    if (repeatLine && t >= repeatLine.to) jump(repeatLine.from, true)
    game.tick(t)
    if (t >= end) {
      t = end
      toggle(false)
    }
    dirty = true
  }
  if (dirty) render()
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
