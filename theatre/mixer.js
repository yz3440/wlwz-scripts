import { voice, profiles, controls, monitor, applyVoice, restoreVoice } from './dialogue.js'

let player, host, loading, pane
let syncing = false

// Tweakpane also emits change events while synchronising a whole preset.
function syncBindings() {
  syncing = true
  try { pane?.refresh() } finally { syncing = false }
}
export function connectMixer(transport) {
  player = transport
  document.querySelector('#voicePanel').onclick = toggle
}

function close() {
  if (host.contains(document.activeElement)) document.activeElement.blur()
  host.hidden = true
  player?.stopLoop()
}
function toggle() {
  if (document.querySelector('#settings[open]')) document.querySelector('#settings').close()
  if (document.querySelector('dialog[open]')) return
  if (host && !host.hidden) return close()
  if (!host) {
    host = document.createElement('aside')
    host.id = 'mixer'
    host.setAttribute('aria-label', '配音调音台')
    host.addEventListener('keydown', e => {
      if (!host.hidden) e.stopPropagation()
    })
    document.body.append(host)
  }
  host.hidden = false
  if (!loading) {
    host.textContent = '正在载入调音台…'
    loading = import('./tweakpane.js').then(({ Pane }) => build(Pane)).catch(error => {
      console.error(error)
      host.textContent = '载入失败 · 按 ~ 关闭并重试'
      loading = null
    })
  }
  requestAnimationFrame(meter)
}
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
  if (e.key === 'Escape' && host && !host.hidden && !document.querySelector('dialog[open]')) {
    close()
  } else if ((e.code === 'Backquote' || e.key === '~' || e.key === '`') && e.target.id !== 'query') {
    if (!e.repeat) toggle()
  } else return
  e.preventDefault()
  e.stopImmediatePropagation()
}, true)
window.addEventListener('pageshow', e => {
  if (!e.persisted) return
  restoreVoice()
  applyVoice()
  syncBindings()
  if (host && !host.hidden && pane) refresh()
})

const get = selector => host.querySelector(selector)
const samples = new Float32Array(2048)
function meter() {
  if (host.hidden) return
  if (pane) {
    let peak = 0
    if (monitor.meter) {
      monitor.meter.getFloatTimeDomainData(samples)
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
    }
    const level = Math.max(0, 1 + 20 * Math.log10(Math.max(peak, 0.001)) / 48)
    get('.level').style.setProperty('--signal', Math.min(100, 100 * level) + '%')
    const state = player?.state()
    const label = !state ? '选回后试听' : state.original ? '原声不处理' :
      state.muted ? '已静音' : voice.bypass ? '已旁路' : monitor.status
    const status = get('.status')
    if (status.textContent !== label) status.textContent = label
    if (state) {
      const play = get('#fxPlay'), loop = get('#fxLoop')
      play.disabled = state.game || state.map
      const text = state.playing ? '暂停' : '播放'
      if (text !== play.textContent) play.textContent = text
      loop.disabled = play.disabled || state.original || !state.canLoop
      loop.ariaPressed = state.loop
    }
  }
  requestAnimationFrame(meter)
}
function refresh() {
  for (const b of host.querySelectorAll('[data-preset]')) {
    const preset = profiles[b.dataset.preset]
    b.ariaPressed = Object.keys(preset).every(k => voice[k] === preset[k])
  }
  get('#fxBypass').ariaPressed = voice.bypass
}
function build(Pane) {
  host.innerHTML = `
    <header><strong>配音调音台</strong><span class="status"></span>
      <button id="fxClose" aria-label="关闭调音台">×</button></header>
    <div class="level"></div>
    <div class="rack">
      <button data-preset="loFi">低保真</button>
      <button data-preset="B">还原 B</button>
      <button data-preset="radio">对讲机</button>
    </div>
    <div id="fxPane"></div>
    <div class="rack">
      <button id="fxPlay">播放</button>
      <button id="fxLoop">循环本句</button>
      <button id="fxBypass" title="仅保留文件自带的压缩">旁路</button>
    </div>
    <footer><span>本机自动保存</span><button id="fxCopy">复制参数</button></footer>`
  pane = new Pane({ container: get('#fxPane') })
  const tabs = pane.addTab({ pages: [{ title: '质感' }, { title: '均衡' }, { title: '压缩' }] })
  const keys = [
    ['bits','hz','crush','drive','output'],
    ['highpass','body','presence','lowpass','rolloff'],
    ['threshold','ratio','knee','attack','release'],
  ]
  keys.forEach((group, i) => {
    for (const key of group) {
      const [label, min, max, step] = controls[key]
      const binding = tabs.pages[i].addBinding(voice, key, { label, min, max, step })
      binding.element.dataset.control = key
      const input = binding.element.querySelector('input')
      input?.setAttribute('aria-label', label)
    }
  })
  function commit() {
    const saved = applyVoice()
    get('footer span').textContent = saved ? '已保存到本机' : '仅本页有效'
    refresh()
  }
  pane.on('change', e => {
    if (syncing) return
    // Make the first sample-rate or depth edit audible even from preset B.
    if ((e.target.key === 'hz' || e.target.key === 'bits') && voice.crush === 0) {
      voice.crush = profiles.loFi.crush
      syncBindings()
    }
    commit()
  })
  for (const button of host.querySelectorAll('[data-preset]')) {
    button.onclick = () => {
      Object.assign(voice, profiles[button.dataset.preset])
      syncBindings()
      commit()
    }
  }
  get('#fxClose').onclick = close
  get('#fxBypass').onclick = () => {
    voice.bypass = !voice.bypass
    commit()
  }
  get('#fxPlay').onclick = () => player.play()
  get('#fxLoop').onclick = () => player.loop()
  get('#fxLoop').hidden = get('#fxPlay').hidden = !player
  get('#fxCopy').onclick = async e => {
    const button = e.currentTarget
    const text = JSON.stringify(voice)
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = '已复制'
      setTimeout(() => button.textContent = '复制参数', 1400)
    } catch {
      window.prompt('复制参数', text)
    }
  }
  refresh()
}
