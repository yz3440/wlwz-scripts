// The underlying mono audio already contains the 14.7 kHz SPU ADPCM pass.
const B = {
  bits: 8, hz: 14700, crush: 0, drive: 2.4, output: 0, bypass: false,
  highpass: 100, body: 1.8, presence: 1.8, lowpass: 5250, rolloff: 4450,
  threshold: 20 * Math.log10(0.09), ratio: 2.7, knee: 6, attack: 6, release: 85,
}
export const profiles = {
  loFi: { ...B, bits: 7, hz: 10000, crush: 80, drive: 2.9, highpass: 140, lowpass: 4150, rolloff: 3300, output: -1 },
  B,
  radio: { ...B, bits: 6, hz: 7500, crush: 95, drive: 4, highpass: 360, body: -2, presence: 5,
    lowpass: 3150, rolloff: 2650, ratio: 4, output: -3 },
}
export const controls = {
  bits: ['位深 · bit', 3, 16, 1],
  hz: ['采样率 · Hz', 3000, 24000, 25],
  crush: ['降质混合 · %', 0, 100, 1],
  drive: ['饱和度', 0.5, 8, 0.1],
  output: ['输出 · dB', -30, 0, 0.5],
  highpass: ['低切 · Hz', 30, 800, 5],
  body: ['520 Hz · dB', -12, 9, 0.1],
  presence: ['2350 Hz · dB', -12, 9, 0.1],
  lowpass: ['高切 · Hz', 1000, 8000, 25],
  rolloff: ['末级高切 · Hz', 1000, 8000, 25],
  threshold: ['阈值 · dB', -48, 0, 0.1],
  ratio: ['压缩比', 1, 12, 0.1],
  knee: ['拐点 · dB', 0, 36, 1],
  attack: ['启动 · ms', 0, 100, 1],
  release: ['释放 · ms', 10, 650, 5],
}
const storage = 'tongfu:voice-fx:1'
export const voice = { ...profiles.loFi }
export const monitor = { status: '等待播放', meter: null }
export function restoreVoice() {
  try {
    const saved = JSON.parse(localStorage.getItem(storage))
    if (!saved) return
    for (const [key, [, min, max]] of Object.entries(controls)) {
      const v = saved[key]
      if (Number.isFinite(v) && v >= min && v <= max) voice[key] = v
    }
    voice.bypass = saved.bypass === true
  } catch { /* Storage can be disabled. */ }
}
if (typeof window !== 'undefined') restoreVoice()
let update
export function applyVoice() {
  update?.()
  try {
    localStorage.setItem(storage, JSON.stringify(voice))
    return true
  } catch {
    return false
  }
}

export function dialogueChain(context) {
  const filter = (type, hz) => {
    const node = context.createBiquadFilter()
    node.type = type
    node.frequency.value = hz
    node.Q.value = type === 'peaking' ? 1 : -3.01
    return node
  }
  const input = context.createGain(), dry = context.createGain(), wet = context.createGain()
  const hp = filter('highpass', 100), lp = filter('lowpass', 5250), tail = filter('lowpass', 4450)
  const body = filter('peaking', 520), presence = filter('peaking', 2350)
  const compressor = context.createDynamicsCompressor(), drive = context.createGain()
  const plain = context.createGain(), crushed = context.createGain(), master = context.createGain()
  const saturation = context.createWaveShaper()
  saturation.oversample = '4x'
  saturation.curve = Float32Array.from({ length: 4097 }, (_, i) =>
    0.8 * Math.tanh(2.4 * 0.45 * (i / 2048 - 1)),
  )
  input.connect(dry).connect(master)
  input.connect(hp).connect(body).connect(presence).connect(lp).connect(compressor)
    .connect(drive).connect(saturation).connect(plain).connect(tail).connect(wet).connect(master)
  master.connect(context.destination)
  monitor.meter = context.createAnalyser()
  monitor.meter.fftSize = 2048
  master.connect(monitor.meter)
  let crusher
  function adjust(initial = false) {
    const set = (param, value) => {
      if (initial) param.value = value
      else param.setTargetAtTime(value, context.currentTime, 0.009)
    }
    set(hp.frequency, voice.highpass)
    set(body.gain, voice.body)
    set(presence.gain, voice.presence)
    set(lp.frequency, voice.lowpass)
    set(tail.frequency, voice.rolloff)
    set(compressor.threshold, voice.threshold)
    set(compressor.ratio, voice.ratio)
    set(compressor.knee, voice.knee)
    set(compressor.attack, voice.attack / 1000)
    set(compressor.release, voice.release / 1000)
    set(drive.gain, voice.drive / 2.4)
    set(master.gain, 10 ** (voice.output / 20))
    set(dry.gain, voice.bypass ? 1 : 0)
    set(wet.gain, voice.bypass ? 0 : 1)
    const mix = crusher ? voice.crush / 100 : 0
    set(plain.gain, 1 - mix)
    set(crushed.gain, mix)
    if (crusher) {
      set(crusher.parameters.get('hz'), voice.hz)
      set(crusher.parameters.get('bits'), voice.bits)
    }
  }
  adjust(true)
  update = adjust
  // Native processing stays connected while the optional worklet loads.
  function unavailable() {
    crusher?.disconnect()
    crusher = null
    monitor.status = '降采样不可用'
    adjust()
  }
  monitor.status = '载入降采样'
  if (context.audioWorklet) {
    context.audioWorklet.addModule(new URL('./crush.js', import.meta.url)).then(() => {
      crusher = new AudioWorkletNode(context, 'voice-crusher', {
        outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit',
        parameterData: { bits: voice.bits, hz: voice.hz },
      })
      crusher.onprocessorerror = unavailable
      saturation.connect(crusher).connect(crushed).connect(tail)
      monitor.status = '实时处理'
      adjust()
    }).catch(unavailable)
  } else unavailable()
  return input
}
// Called inside a play gesture. Attach the media element only once, after
// the context is running, so unsupported or blocked Web Audio keeps native playback.
export function dialogueEffect(element) {
  let context, source
  let failed = false
  return function enable() {
    if (failed || !globalThis.AudioContext) {
      monitor.status = '网页音效不可用'
      return
    }
    function attach() {
      if (source || failed || context.state !== 'running') return
      const input = dialogueChain(context)
      source = context.createMediaElementSource(element)
      source.connect(input)
    }
    function fallback(error) {
      if (source) {
        source.disconnect()
        source.connect(context.destination)
      }
      failed = true
      monitor.status = '网页音效不可用'
      console.warn('Playing the compressed dub without live processing', error)
    }
    try {
      context ??= new AudioContext({ latencyHint: 'interactive' })
      if (context.state === 'running') attach()
      else context.resume().then(attach).catch(fallback)
    } catch (error) {
      fallback(error)
    }
  }
}
