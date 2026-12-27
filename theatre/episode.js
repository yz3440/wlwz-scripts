import { readFileSync, existsSync } from 'node:fs'
import { broadcastCard, broadcastCast } from './broadcast.js'

function seconds(stamp) {
  const [h, m, s] = stamp.replace(',', '.').split(':').map(Number)
  return h * 3600 + m * 60 + s
}

// The local preview can stage episodes before a verified public mix is ready.
export const released = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
export const staged = [...released]

// Recording seconds. Omitted DVD scenes remain in readAlignment() for inspection.
const omitted = { 2: [1], 6: [11] }
const edits = {
  7: {
    2: 94,
    3: 195,
    5: 403,
    6: 518,
    7: 642,
    8: 815,
    10: 979,
    13: 1257,
    14: 1290,
    19: 1917,
    20: 2014,
    21: 2083,
    23: 2296,
  },
  8: {
    2: 67,
    4: 375,
    6: 747,
    8: 972,
    9: 1064,
    10: 1162,
    11: 1269,
    12: 1323,
    14: 1793.3,
    15: 1796.8,
    17: 1878,
    19: 1979,
    20: 2155,
    21: 2206,
    22: 2370,
  },
  9: {
    2: 202,
    4: 427,
    6: 704,
    8: 968,
    10: 1175,
    11: 1257.5,
    12: 1292,
    15: 1556,
    16: 1578,
    18: 1897,
    22: 2341,
    23: 2444,
  },
  10: {
    3: 284,
    4: 397,
    5: 486,
    6: 637,
    7: 752,
    8: 885,
    10: 1144,
    11: 1227,
    12: 1294,
    13: 1480,
    14: 1607,
    15: 1676,
    18: 1917,
    19: 1951,
    20: 2108,
  },
  3: { 2: 167, 3: 369, 4: 444, 6: 658, 7: 752, 10: 1219, 11: 1246, 17: 2099, 18: 2191, 19: 2314 },
  4: { 2: 34, 7: 630, 8: 705, 9: 764, 11: 1207, 12: 1247, 15: 1623, 16: 1759, 17: 1925 },
  5: { 4: 505, 5: 650, 7: 834, 10: 1058, 11: 1161, 12: 1231.7, 13: 1258, 15: 1594, 16: 1721, 20: 2227 },
  6: {
    2: 101,
    3: 128,
    4: 152.3,
    5: 266,
    6: 373,
    7: 473,
    9: 653,
    10: 733,
    12: 837,
    13: 846,
    14: 870.5,
    17: 1211.5,
    18: 1236.5,
    22: 1894,
    23: 1996,
    24: 2118,
    25: 2407,
  },
}

// This snapshot can be inspected before anyone has authored blocking or cut times.
export function readAlignment(ep) {
  if (!Number.isSafeInteger(ep) || ep < 1) throw Error('Invalid episode number')
  const root = new URL('../content-output/episodes/' + ep + '/', import.meta.url)
  const pair = ['clean_match/', 'clean-match/']
    .map((p) => new URL(p, root))
    .find((p) => ['script_w_id.json', 'subtitles_with_id.srt'].every((f) => existsSync(new URL(f, p))))
  if (!pair) throw Error('Missing matched script and subtitles for episode ' + ep)
  const read = (name) => readFileSync(new URL(name, pair), 'utf8')
  const script = JSON.parse(read('script_w_id.json'))
  const lines = new Map()
  const all = script.scenes.map((sc) => {
    const actions = []
    let before = []
    for (const p of sc.performances ?? []) {
      if (p.type === 'action') {
        actions.push(p.description)
        continue
      }
      before = []
      for (const d of p.performances ?? []) {
        if (d.type === 'line') {
          lines.set(d.lineId, {
            speaker: p.speaker,
            script: d.line,
            direction: before.join(' '),
            reactions: [],
          })
          before = []
        } else if (d.type === 'speaker-action') before.push(d.description)
        else if (d.type === 'reaction') {
          const previous = p.performances.slice(0, p.performances.indexOf(d)).findLast((part) => part.lineId)
          if (previous) lines.get(previous.lineId).reactions.push(d)
        }
      }
    }
    return {
      ep,
      n: sc.sceneNumber,
      place: sc.location || '过场',
      time: sc.timeOfDay || sc.cutSceneName,
      actions,
      cues: [],
    }
  })
  for (const block of read('subtitles_with_id.srt')
    .trim()
    .split(/\r?\n\r?\n/)) {
    const [index, range, subtitle] = block.split(/\r?\n/)
    const [start, end] = range.split(' --> ').map(seconds)
    const match = subtitle.match(/^(.*?)\s*\[(ep\d+-s(\d+)-l(\d+))\]$/)
    if (!match && ep >= 7) {
      const { n, cue } = broadcastCard(ep, +index, subtitle)
      all[n - 1].cues.push({ start, end, ...cue })
      continue
    }
    if (!match || !match[2].startsWith('ep' + ep + '-') || !lines.has(match[2]))
      throw Error('Unresolved cue ' + block)
    const [, text, id, n, l] = match
    const scene = all[n - 1]
    if (scene?.n !== +n || !(start >= 0 && end > start)) throw Error('Invalid scene or timing ' + block)
    scene.cues.push(broadcastCast(ep, +index, { start, end, id, l: +l, text, ...lines.get(id) }))
  }
  return { title: script.name, scenes: all }
}

export function loadEpisode(ep = 1) {
  if (!staged.includes(ep)) throw Error('Unknown episode')
  const { title, scenes: all } = readAlignment(ep)
  const scenes = all.filter((sc) => !omitted[ep]?.includes(sc.n))
  const cuts =
    edits[ep] ??
    (ep === 2
      ? {
          4: 54,
          5: 516.5,
          6: 631,
          7: 757,
          8: 882,
          9: 1063,
          10: 1210,
          11: 1243,
          13: 1570,
          14: 1689,
          15: 1771,
          16: 1932,
          17: 2070,
          18: 2158,
          19: 2300,
        }
      : {
          2: 115,
          3: 120.6,
          5: 235,
          21: 680,
          22: 715,
          23: 743,
          25: 946,
          26: 1171,
          27: 1249,
          28: 1391,
          29: 1426,
          30: 1556,
          31: 1626,
          32: 1853,
          33: 2012,
          34: 2123,
          35: 2209,
          36: 2399,
        })
  for (const [i, sc] of scenes.entries()) {
    // Preserve source cards on disk. A repeated OCR result for the very same line can be
    // nested in the preceding exposure (e.g. 5.1.33). Only merge overlapping duplicates.
    sc.cues = sc.cues.reduce((out, card) => {
      const prior = out.at(-1)
      if (prior && prior.end > card.start && prior.text === card.text && prior.id === card.id)
        prior.end = Math.max(prior.end, card.end)
      else out.push(card)
      return out
    }, [])
    const first = sc.cues[0]?.start
    const last = scenes[i - 1]?.cues.at(-1)?.end ?? 0
    sc.start = Math.max(last, Math.min(first ?? Infinity, cuts[sc.n] ?? first - 0.35))
    if (!i) sc.start = first
    if (!Number.isFinite(sc.start) || (i && sc.start <= scenes[i - 1].start))
      throw Error('Missing cut for episode ' + ep + ' scene ' + sc.n)
    if (i) scenes[i - 1].end = sc.start
  }
  scenes.at(-1).end = scenes.at(-1).cues.at(-1).end + 1.5
  return { ep, title, scenes, start: scenes[0].start, end: scenes.at(-1).end }
}
