import { sequence, frame, cut } from './blocking.js'
// Reusable crossings for the second episode's later scenes. Keep performers
// waiting beyond the doorway in the same world as the on-camera cast.
import {
  actor,
  channel,
  close,
  open,
  knock,
  path,
  walk,
  turn,
  point,
  crouch,
  reach,
  pulse,
} from './animation.js'
import { bedroom, threshold } from './bedroom.js'

const east = Math.PI / 2,
  west = -east
const enter = (t, x, z, face) => [
  walk(t, t + 1.42, 13.19, threshold.z, east),
  walk(t + 1.42, t + 3.56, x, z, face),
]
const leave = (t, x = 10.24) => [
  walk(t, t + 1.96, 13.24, threshold.z, west),
  walk(t + 1.96, t + 3.61, x, threshold.z, west),
]
const doors = {
  7: channel(1, close(789.7, 790.28), open(793.1, 793.8)),
  15: channel(1, close(1828.9, 1829.66), open(1835.32, 1836.1)),
}
export const routes = {
  5: {
    郭芙蓉: actor(
      path(
        [15.87, -9.15, west],
        walk(564, 567, 12.91, -10.3, west),
        walk(602, 606, 15.99, -9.04, west),
        walk(613, 617, 13.07, -9.11, 0.28),
      ),
      { outfit: 'white' },
      crouch(618, 632, 1, 1),
    ),
    莫小贝: path([8.51, -10.7, 0.16], walk(535, 537, 9.09, -11.28, 0.25)),
  },
  7: {
    佟湘玉: path(
      [16.23, -10.99, 0.53],
      ...leave(784),
      walk(787.61, 788.64, 9.45, -9.02, west),
      walk(831.5, 833.88, 11.19, -10.39, east),
      ...enter(834, 16.23, -10.99, 0.53),
    ),
    莫小贝: path([16.15, -9.16, east], ...leave(785.46, 11.1), ...enter(793.9, 16.15, -9.16, east)),
  },
  8: {
    郭芙蓉: path([16.61, -9.13, -0.77], walk(923.03, 925, 17.57, -11.19, 0, 0.78)),
    莫小贝: path([11.23, -10.39, east], ...enter(898.8, 15.34, -9.72, 2.09), ...leave(1052)),
    白展堂: path(
      [9.46, -10.48, east],
      walk(922, 923.85, 11.09, -10.39),
      ...enter(924, 16.53, -11.47, 1.37),
      ...leave(1038, 9.13),
    ),
  },
  11: {
    邢育森: path(
      [8.61, 1.03, west],
      walk(1296.97, 1298.62, 5.64, 1.21),
      walk(1298.62, 1301.81, 1.24, 1.63, -0.94),
    ),
    燕小六: path(
      [9.83, 1.12, west],
      walk(1297.83, 1299.96, 5.66, 1.19),
      walk(1299.96, 1302.76, 2.45, 1.7, -1.25),
    ),
  },
  12: {
    佟湘玉: path([11.24, -10.39, east], ...enter(1474.01, 16.18, -9.46, 1.34), ...leave(1557.21)),
    莫小贝: path(
      [16.23, -10.67, 1.12],
      walk(1475, 1476.39, 15.72, -11.66, -0.64),
      ...leave(1477.63),
      walk(1481.24, 1482.74, 9.49, -8.29, west),
    ),
  },
  15: {
    佟湘玉: path([15.53, -10.99, 0.58], ...leave(1823), walk(1826.61, 1828.23, 8.12, -9.71, west)),
    白展堂: path([16.11, -9.09, 1.71], ...leave(1824.65), walk(1828.26, 1830.16, 8.34, -11.49, west)),
    莫小贝: actor(
      path(
        [10.15, -8.07, 2.7],
        walk(1829.6, 1831.45, 11.23, -10.39, east),
        ...enter(1836.2, 16.15, -9.16, east),
      ),
      {},
      knock(1831.7, 1832.05),
      knock(1833.3, 1833.65, 1834.02),
    ),
  },
  17: {
    吕秀才: path(
      [11.18, -10.39, east],
      ...enter(2095.93, 14.05, -8.92, 1.98),
      ...leave(2126.11),
      walk(2129.72, 2131.06, 8.31, -9.22, west),
    ),
    白展堂: path(
      [9.3, -10.37, east],
      walk(2095.67, 2097.39, 11.03, -10.39, east),
      ...enter(2097.45, 14.97, -11.68, 0.59),
      ...leave(2127.81),
    ),
  },
  18: {
    吕秀才: path([-5.08, 1.66, east], walk(2225.15, 2227.83, -1.72, 1.71, 1.68)),
    李大嘴: path([-4.85, -1.06, east], walk(2226, 2229.28, -1.15, -0.93, 0.4)),
    佟湘玉: actor(
      path(
        [-3.31, -5.18, 0, 3.32],
        walk(2231.49, 2234.92, -3.31, -2.32, east, 1.66),
        walk(2235, 2238.6, -1, -2.32, east, 0.19),
        walk(2238.6, 2240.42, 0.45, -0.96, -0.42, 0),
      ),
      {},
      point(2241.8, 2242.45),
    ),
  },
  19: {
    郭芙蓉: path(
      [2.67, 1.64, west],
      walk(2359, 2362, 0.89, 1.64, west),
      walk(2431.86, 2435.6, 7.29, 0.83, east, 0.24),
    ),
    白展堂: actor(
      path(
        [-0.61, 1.64, east],
        walk(2432.35, 2435.54, 6.16, 0.93, east),
        turn(2438.2, 2438.89, west),
        walk(2451, 2454.78, 1.22, 1.69, west),
      ),
      {},
      point(2435.3, 2436.36),
    ),
    李大嘴: path(
      [-1.23, -0.95, 0.4],
      walk(2436, 2439, 3.44, -1.95, 1.21),
      walk(2445.91, 2450, -0.66, -0.96, 3.1),
    ),
    吕秀才: path(
      [0.11, -0.97, -0.5],
      walk(2435.91, 2438.21, 3.04, -0.95),
      walk(2438.21, 2439.42, 4.69, 0.24, 0.9),
      walk(2447, 2448.62, 3.25, -0.97),
      walk(2448.62, 2451.7, 0.71, -0.95, west),
    ),
    佟湘玉: path(
      [1.54, -0.93, -0.44],
      walk(2435.8, 2439.02, 5.63, -0.74, 0.77),
      walk(2448.15, 2452.51, 2.02, -0.92, west),
    ),
    邢育森: path([9.44, -4.57, 0], walk(2452.89, 2456.21, 9.21, 1.53, 3.01)),
    燕小六: actor(path([9.21, -5.98, 0], walk(2453.19, 2456.72, 9.02, 0.13, 0.13)), { outfit: 'blue' }),
  },
}

// Reuse the same room coverage and actor rig for the wash and letter scenes.
const cameras = {
  chair: frame([16.26, 1.94, -6.12], [16.67, 1.12, -9.39], 43, '郭芙蓉'),
  close: frame([16.78, 1.48, -7.51], [17.42, 1.18, -9.26], 36, '郭芙蓉'),
  pair: frame([16.26, 1.94, -6.12], [16.72, 1.1, -9.39], 43, '郭芙蓉', '莫小贝'),
  latch: frame([15.54, 1.62, -9.31], [12.09, 1.26, -10.39], 45, '门'),
  through: frame([15.54, 1.62, -9.31], [12.09, 1.26, -10.39], 45, '莫小贝'),
  return: frame([15.49, 2.27, -6.2], [14.61, 1.15, -10.34], 54, '莫小贝'),
  wide: frame([15.72, 2.17, -6.08], [16.38, 1.15, -9.75], 51, '郭芙蓉', '佟湘玉'),
}
const marks = { 门: [threshold.x, 1.21, threshold.z] }
const seat = () => true
const seated = (at) =>
  actor(path([17.41, -9.26, -1.05]), {
    outfit: 'white',
    sit: true,
    hit: (t) => Math.abs(t - at) < 0.3,
    recoil: (t) => pulse(t, at, 0.32),
  })
const wash = sequence({
  start: 757,
  end: 882,
  cameras,
  marks,
  cast: {
    ...routes[7],
    郭芙蓉: seated(808.4),
    莫小贝: actor(routes[7].莫小贝, {}, reach(793.25, 814), crouch(797.38, 814, 1, 0.54)),
  },
  props: { door: doors[7], seat, basin: (t) => t >= 793.2 },
  cuts: [
    cut(757, 'wide'),
    cut(769, 'pair'),
    cut(780, 'wide'),
    cut(784.6, 'chair'),
    cut(786, 'close'),
    cut(794.48, 'through'),
    cut(795.44, 'return'),
    cut(797.32, 'pair'),
    cut(808.16, 'close'),
    cut(810.12, 'pair'),
    cut(835.38, 'chair'),
    cut(836.84, 'wide'),
    cut(852, 'close'),
    cut(855, 'wide'),
    cut(873, 'pair'),
  ],
  evidence: [
    [786.5, 'ep2-s7-l8', '掌柜和小贝出去'],
    [795.24, 'ep2-s7-l10', '小贝端水进来'],
  ],
})
const letter = sequence({
  start: 1771,
  end: 1932,
  cameras: {
    ...cameras,
    bandage: frame([16.09, 2, -6.3], [16.61, 1.11, -9.48], 47, '郭芙蓉', '白展堂'),
  },
  marks,
  cast: {
    ...routes[15],
    郭芙蓉: seated(1774.5),
    白展堂: actor(routes[15].白展堂, {}, crouch(1771, 1797, 1, 0.4), reach(1771, 1797)),
    莫小贝: actor(routes[15].莫小贝, {}, reach(1872, 1878)),
  },
  props: { door: doors[15], seat, letter: (t) => t > 1872 },
  cuts: [
    cut(1771, 'bandage'),
    cut(1776, 'wide'),
    cut(1786, 'bandage'),
    cut(1798, 'close'),
    cut(1802, 'wide'),
    cut(1818.61, 'bandage'),
    cut(1824.85, 'chair'),
    cut(1826.72, 'close'),
    cut(1831.19, 'latch'),
    cut(1832.19, 'close'),
    cut(1835.26, 'latch'),
    cut(1836.61, 'through'),
    cut(1837.59, 'return'),
    cut(1839.72, 'pair'),
    cut(1852, 'close'),
    cut(1857, 'pair'),
    cut(1886, 'close'),
    cut(1894, 'pair'),
  ],
  evidence: [
    [1831.7, 'ep2-s15-l22', '门外敲门'],
    [1837.26, 'ep2-s15-l23', '小贝进门'],
  ],
})
export const byScene = new Map([
  [2, bedroom],
  [3, bedroom],
  [4, bedroom],
  [7, wash],
  [15, letter],
])
export const sequences = [...new Set(byScene.values())]
