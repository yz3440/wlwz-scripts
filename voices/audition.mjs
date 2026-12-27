// Run with Node 22+ and FFmpeg after generating the two public (synthetic-only) mixes.
import { encode } from './vag.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const here = new URL('.', import.meta.url)
const out = new URL('renders/ps1-audition/', here)
mkdirSync(out, { recursive: true })
const rate = 24000
const takes = ['ep1-s1-l12-c15', 'ep1-s1-l3-c3', 'ep2-s4-l33-c65', 'ep2-s3-l6-c20']
const settings = [
  { key: '0', label: 'Clean', hz: rate, color: 'Untreated synthesis' },
  { key: 'A', label: 'Cutscene', hz: 22050, color: 'Clear, lightly softened',
    eq: 'highpass=f=65,lowpass=f=8500', ratio: 1.6, drive: 1.2, rolloff: 8200 },
  { key: 'B', label: 'Dialogue', hz: 14700, color: 'Warm mids, grainy edges',
    eq: 'highpass=f=100,equalizer=f=520:t=q:w=1:g=1.8,equalizer=f=2350:t=q:w=1:g=1.8,lowpass=f=5250',
    ratio: 2.7, drive: 2.4, rolloff: 4450 },
  { key: 'C', label: 'Lo-fi', hz: 8820, color: 'Narrow, gritty and forward',
    eq: 'highpass=f=175,equalizer=f=1550:t=q:w=1:g=3,lowpass=f=3400',
    ratio: 4, drive: 4, rolloff: 3450 },
]
const gain = db => 10 ** (db / 20)
const pcm = ['-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0']
function ff(args, input) {
  return execFileSync('ffmpeg', ['-nostdin','-v','error', ...args, 'pipe:1'], { input, maxBuffer: 8e6 })
}
function measure(input) {
  // Only measure. Use constant gain so the envelope within each line is unchanged.
  const r = spawnSync('ffmpeg', ['-hide_banner','-nostats', ...pcm,
    '-af','loudnorm=print_format=json','-f','null','-'], { input })
  assert.equal(r.status, 0, r.stderr.toString())
  const report = JSON.parse(r.stderr.toString().match(/\{[^{}]+\}/s)[0])
  const lu = Number(report.input_i), peak = Number(report.input_tp)
  assert.ok(Number.isFinite(lu) && Number.isFinite(peak))
  return { lu, peak }
}
function scale(buf, db) {
  const y = Buffer.from(buf), factor = gain(db)
  for (let i = 0; i < y.length; i += 4) y.writeFloatLE(y.readFloatLE(i) * factor, i)
  return y
}

function processTake(x, profile) {
  if (!profile.eq) return x
  const {eq, ratio, drive, hz} = profile
  const filter = [eq, 'acompressor=threshold=0.09:ratio='+ratio+':attack=6:release=85',
    'volume='+drive, 'asoftclip=type=tanh:oversample=4', 'volume=0.80', 'aresample='+hz].join(',')
  const samples = ff([...pcm,'-af',filter,'-f','s16le'], x)
  const vag = encode(samples, hz)
  const decoded = ff(['-f','vag','-i','pipe:0','-af','lowpass=f='+profile.rolloff,'-ar',String(rate),'-f','f32le'], vag)
  assert.ok(decoded.length >= x.length - 8 && decoded.length <= x.length + 4 * 90)
  const aligned = Buffer.alloc(x.length)
  decoded.copy(aligned)
  return aligned
}

const lines = [], streams = settings.map(() => [])
let clock = 0
for (const id of takes) {
  const ep = id[2]
  const path = new URL('renders/episode-'+ep+'-public', here).pathname
  const rows = JSON.parse(readFileSync(path+'.json','utf8'))
  const row = rows.find(r => r.id === id)
  assert.ok(row && !row.review && row.source === 'synthetic')
  const start = (row.mix_start - rows[0].start) / 1000, duration = row.mixed_ms / 1000
  const x = ff(['-ss',String(start),'-t',String(duration),'-i',path+'.wav',
    '-ac','1','-ar',String(rate),'-f','f32le'])
  assert.equal(x.length, row.mixed_ms * 96)
  const { lu, peak } = measure(x)
  const clean = scale(x, Math.min(-20-lu, -4-peak))
  const versions = settings.map(profile => processTake(clean, profile))
  const levels = versions.map(measure)
  const target = Math.min(-19, ...levels.map(l => l.lu - l.peak - 1.8))
  const line = { id, speaker: row.speaker, text: row.text, start: clock, end: clock + duration + 0.42 }
  lines.push(line)
  clock = line.end
  for (const [i, level] of levels.entries()) {
    const v = scale(versions[i], target-level.lu)
    // A short common fade guards the splice between unrelated lines.
    for (let k = 0; k < 120; k++) for (const p of [4*k, v.length-4-4*k]) {
      v.writeFloatLE(v.readFloatLE(p) * k / 120, p)
    }
    streams[i].push(Buffer.alloc(120*96),v,Buffer.alloc(300*96))
  }
  console.log(row.speaker, 'target',target.toFixed(1),'LUFS')
}
const tracks = settings.map(({key,label,hz,color},i) => {
  const input = Buffer.concat(streams[i])
  const file = key+'-'+label.toLowerCase()+'.wav'
  const dest = new URL(file, out)
  execFileSync('ffmpeg',['-v','error','-y',...pcm,'-c:a','pcm_s16le',dest.pathname],{input})
  const check = ff(['-i',dest.pathname,'-f','f32le'])
  assert.equal(check.length,input.length)
  const levels = measure(check)
  assert.ok(levels.peak < -1)
  console.log(file, levels, check.length/4,'samples')
  return {key,label,hz,color,file,...levels, audio:readFileSync(dest).toString('base64')}
})
assert.ok(Math.max(...tracks.map(t=>t.lu)) - Math.min(...tracks.map(t=>t.lu)) < 0.5)
const page = readFileSync(new URL('audition.html',here),'utf8')
const json = JSON.stringify({lines,tracks}).replaceAll('<','\\u003c')
writeFileSync(new URL('index.html',out),page.replace('/*AUDITION*/null',()=>json))
