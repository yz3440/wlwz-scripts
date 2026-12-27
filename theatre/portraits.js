// Crop coordinates in the 600 × 480 episode file, measured from the full frame.
// The eye line falls at about 43% and the lips at 77% of the facial patch.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

// Costume swatches come from unobstructed parts of the same recording.
const shots = {
  肩披: [104.6, 64, 302, 99, 111],
  披领: [155.5, 108, 306, 135, 66],
  粉衫: [110.9, 450, 359, 48, 60],
  帽檐: [155.5, 155, 88, 95, 61],
  邢育森: [155.5, 156, 130, 104, 148],
  佟湘玉: [267.5, 170, 90, 158, 244],
  郭芙蓉: [1341.5, 251, 94, 158, 222],
  白展堂: [800.5, 290, 90, 144, 214],
  李大嘴: [1030.5, 413, 50, 116, 176],
  莫小贝: [225, 104, 182, 84, 120],
  小青: [1081.5, 148, 102, 134, 208],
  吕秀才: [1001.5, 168, 117, 152, 214],
  小米: [1108.5, 333, 90, 82, 126],
  王公子: [2043.12, 315, 89, 34, 56],
}

const crops = {
  1: shots,
  2: { 燕小六: [2047.6, 191, 135, 93, 117] },
  3: {
    朱先生: [2268.5, 244, 96, 109, 157],
    食客甲: [791.44, 371, 153, 66, 95],
    食客乙: [801.98, 332, 175, 64, 93],
  },
  4: { 大嘴娘: [1896.08, 268, 73, 150, 216] },
  5: {
    慕容嫣: [835.74, 218, 94, 177, 256],
    展红绫: [778.72, 188, 79, 165, 239],
    米铺伙计: [95.34, 247, 108, 161, 232],
  },
  6: {
    蕙兰父: [876.48, 201, 144, 90, 129],
    杨蕙兰: [1006.86, 267, 119, 144, 208],
    上官云顿: [2216.2, 262, 105, 145, 209],
  },
  8: { 姬无命: [1019.72, 292, 111, 128, 190] },
  9: { 窦先生: [842.43, 233, 96, 148, 208], 张青: [1715, 269, 149, 64, 82] },
}
export function portraits(source, cache, ep = 1, strict = false) {
  if (!source && strict) throw Error('Missing recording for episode ' + ep)
  const paths = new Map(),
    faces = {}
  if (source) {
    mkdirSync(cache, { recursive: true })
    for (const [name, [t, x, y, w, h]] of Object.entries(crops[ep] ?? {})) {
      const key = (ep === 1 ? 'face-' : 'ep' + ep + '-face-') + [t, x, y, w, h].join('-') + '.png'
      const path = resolve(cache, key)
      try {
        if (!existsSync(path) || statSync(path).mtimeMs < statSync(source).mtimeMs)
          execFileSync('ffmpeg', [
            '-v',
            'error',
            '-nostdin',
            '-y',
            '-ss',
            String(t),
            '-i',
            source,
            '-frames:v',
            '1',
            '-vf',
            'crop=' + [w, h, x, y].join(':') + ':exact=1,scale=96:128:flags=lanczos',
            path,
          ])
        paths.set(key, path)
        faces[name] = key
      } catch (e) {
        if (strict) throw e
        console.warn('Missing portrait', name, e.message)
      }
    }
  }
  return { paths, faces }
}
