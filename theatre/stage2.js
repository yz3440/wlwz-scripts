import { routes, byScene } from './routes.js'
import { smooth as ease, hold as sustain } from './animation.js'
// The broadcast skips DVD scene 1. Times are on the CCTV recording clock.
const tong = '佟湘玉',
  bai = '白展堂',
  guo = '郭芙蓉',
  bei = '莫小贝',
  li = '李大嘴',
  lu = '吕秀才',
  xing = '邢育森',
  yan = '燕小六'
export function second(sc, t) {
  const { n, cues } = sc
  const cue = cues.findLast((c) => c.start <= t) ?? cues[0]
  const talking = !!cue && t >= cue.start && t < cue.end
  if (byScene.has(n)) {
    const shot = byScene.get(n).sample(t)
    const speakers = cue?.speaker === '众人' ? Object.keys(shot.cast) : (cue?.speaker.split('、') ?? [])
    return { ...shot, cue, speakers, talking }
  }
  const cast = {},
    props = {}
  const put = (name, x, z, pose = {}, y = 0) => (cast[name] = { x, z, y, ...pose })
  const between = (a, b) => t >= a && t < b
  const go = (a, d) => ease((t - a) / d)
  const hold = (a, b, d = 0.4) => sustain(t, a, b, d)
  const jab = (at) => hold(at - 0.18, at + 0.14, 0.19)
  let eye = [0.35, 2.67, 5.48],
    aim = [0.5, 1.15, 0.15],
    fov = 46,
    impact,
    wide = false,
    focus
  const bedside = sc.place === '女寝'
  let cut
  if (bedside) {
    eye = [16.19, 2.25, -6.23]
    aim = [16.18, 1.14, -10.34]
    fov = 46
    const sick = { outfit: n === 12 ? 'jade' : n === 17 ? 'coat' : 'white' }
    const sleep = (recline, opts = {}) => {
      put(guo, 17.57, -11.19, { ...sick, bed: true, recline, face: 0, ...opts }, 0.78)
      props.quilt = true
      if (n === 8 && cue?.speaker === guo && t < 1030 && t >= cue.start) focus = guo
    }
    if (n === 6) {
      const faint = hold(638, 662, 0.68)
      put(guo, 16.49, -9.25, { ...sick, crouch: faint, hit: between(639, 662), recoil: jab(638.6) })
      put(bei, 17.69, -9.04, { reach: between(653, 660) })
      put(bai, 15.42, -8.69, { mask: t < 661, reach: faint, crouch: faint })
      put(tong, 16.23, -10.58, { mask: t < 672 })
      put(li, 17.76, -7.97, { mask: t < 673, reach: hold(636, 639) })
      put(lu, 14.08, -8.78, { mask: t < 674 })
      props.stretcher = t < 657
      eye = [15.79, 2.66, -6.08]
      aim = [16.06, 1.06, -9.39]
      fov = 59
      wide = between(636, 645)
    }
    if (n === 8) {
      const press = jab(949.6) + jab(977.61) + jab(1004.1)
      if (t < 925) put(guo, 16.61, -9.13, { ...sick, hit: between(886, 905), bed: go(923.03, 1.97) })
      else sleep(hold(926, 1030, 1.07), { recoil: press })
      put(bai, 16.53, -11.47, { face: 1.37, press, point: press, reach: hold(930, 936) })
      cut = [882, 942, 951, 975, 980, 1003.4, 1005.1].findLast((at) => at <= t)
      if ([942, 975, 1003.4].includes(cut)) {
        eye = [16.43, 2.36, -9.58]
        aim = [17, 1.19, -11.71]
        fov = 44
        wide = true
      }
    }
    if (n === 12 || n === 17) {
      if (n === 17) {
        eye = [16.17, 2.28, -6.06]
        aim = [15.99, 1.18, -10.02]
        fov = 54
      }
      put(guo, 17.38, -9.24, { ...sick, sit: n === 12, reach: n === 12 && t > 1558 ? 1 : 0 })
      props.seat = n === 12
      if (n === 17) put(tong, 16.18, -9.46)
      if (n === 12 && t > 1558) focus = guo
    }
  } else if (n === 5 || n === 13) {
    // The doorway is east of the mill. Keep the crossing lane in front of it free.
    eye = [8.46, 2.09, -6.23]
    aim = [8.49, 1.06, -9.53]
    fov = 46
    if (n === 5) {
      const jabLi = jab(556) + jab(597.45)
      put(bai, 7.83, -9.47, { point: jabLi, mask: t > 622 })
      put(li, 9.03, -9.36, {
        freeze: between(556.1, 560) || between(597.45, 600),
        hit: !!jabLi,
        mask: t > 622,
      })
      put(tong, 10.32, -9.57)
      put(lu, 6.54, -9.08, { mask: t > 622 })

      props.stretcher = t >= 622
      fov = 50
      cut = t < 601 ? sc.start : t < 622 ? 601 : 622
      if (cut === 601) {
        aim = [14.53, 1.13, -9.4]
        eye = [15.49, 2, -6.08]
        fov = 54
        wide = true
      }
    }
    if (n === 13) {
      const approach = go(1571, 8.8)
      const feint = hold(1584.1, 1586.6, 0.43) + hold(1591, 1592, 0.36)
      const flee = go(1669, 3.1)
      put(bai, 5.19 + 2.17 * approach - 2.93 * flee, -9.26 + 0.52 * flee, {
        walk: approach < 1 || (flee > 0 && flee < 1),
        face: flee > 0 ? -1.44 : undefined,
        reach: 0.56,
      })
      put(guo, 9.43 - 0.74 * feint, -9.44, { outfit: 'jade', point: feint, crouch: hold(1666, 1673) })
      props.lantern = true
      aim[0] -= 1.35 * (1 - approach) + 1.19 * flee
      eye[0] -= 1.47 * (1 - approach) + 1.29 * flee
      fov = 55
    }
  } else if (n === 10) {
    // The wordless vignette uses an empty ivory stage and a pile of sacks.
    const thief = go(1219, 2.1),
      swipe = hold(1231, 1235, 0.65)
    put(xing, -1.36, 0, { point: swipe })
    put(yan, 1.36, 0, { reach: swipe })
    put(guo, 0, -0.24, { outfit: 'coat', crouch: 1 - thief, reach: thief })
    props.sacks = true
    aim = [0, 1.05, 0]
    eye = [0, 1.61, 4.64]
    wide = true
  } else {
    const clash = hold(1744.93, 1747.63, 0.75)
    if (n === 9) {
      const stagger = go(1065, 9)
      put(guo, 3.14 - 2.22 * stagger, 1.69, {
        outfit: 'white',
        walk: stagger < 1,
        stride: stagger * 5 * Math.PI,
        freeze: t > 1163.58,
      })
      put(tong, -0.35, 1.56, { reach: hold(1074, 1079) })
      put(bai, -1.56, 1.66, { point: jab(1163.45) })
      put(bei, 2.19, -0.91)
      put(lu, 0.92, -0.98)
      put(li, -0.49, -0.96)
      if (t > 1190) focus = guo
    }
    if (n === 11 || n === 14 || n === 16) {
      if (n === 11 || n === 16) put(bai, -1.64, 1.57, { reach: hold(1312, 1316) + hold(1970, 1975) })
      if (n !== 14) put(tong, n === 11 ? 2.36 : 1.33, -0.89, { reach: hold(1444, 1449) })
      if (n === 11) {
        put(li, -1.23, -0.95)
        put(lu, 0.08, -0.94)
        put(guo, -0.48, 1.76, { outfit: 'jade', point: hold(1338, 1343) })
      }
      if (n === 14) put(guo, -0.63, 1.68, { outfit: 'jade', point: jab(1748.04), recoil: jab(1764.92) })
      const seat = n === 16 ? hold(1942, 1986) : n === 11 ? hold(1315, 1391) : 0
      const launch = go(1747.94, 0.91)
      put(xing, 1.91, 1.63, {
        crouch: seat * 0.87 + hold(1457, 1466),
        hit: between(1457, 1466),
      })
      put(
        yan,
        0.49 - 0.12 * clash - 0.01 * launch,
        1.7,
        {
          reach: hold(2031, 2057),
          point: clash,
          recoil: n === 14 ? Math.sin(launch * Math.PI) : 0,
          crouch: n === 14 ? launch : 0,
        },
        n === 14 ? 0.64 * Math.sin(launch * Math.PI) : 0,
      )
      if (n === 14) {
        props.blade = t > 1743 && t < 1766
        wide = between(1743, 1765)
      }
      if (n === 16 && between(2030, 2057)) focus = yan
      eye = [0.65, 2.25, 5.51]
      aim = [0.67, 1.14, 1.07]
      fov = 50
    }
    if (n === 18) {
      const grab = hold(2194, 2212, 0.7)
      put(guo, 1.19 - 0.48 * grab, 1.72, { outfit: 'white', reach: grab, point: jab(2207.88) })
      put(bai, -0.48, 1.63, { reach: grab, recoil: jab(2242) + jab(2275), crouch: go(2275, 0.56) })
      if (t > 2225) {
        put(lu, -1.72, 1.71, { reach: hold(2271, 2275) })
        props.stool = between(2271, 2278)
        wide = props.stool
      }
    }
    if (n === 19) {
      cut = t < 2431.8 ? sc.start : t < 2435.29 ? 2431.8 : t < 2455 ? 2435.29 : 2455
      put(bai, -0.61, 1.64, { reach: hold(2320, 2331) })
      put(guo, 2.67, 1.64, { outfit: 'jade', freeze: t >= 2435.6 })
      put(xing, 9.21, 1.53, { point: hold(2478, 2482) })
      props.bundle = t < 2431.8
      if (cut === 2431.8) {
        const follow = go(2431.86, 3.74)
        eye = [1.21 + 4.17 * follow, 1.92, 5.52]
        aim = [0.5 + 5.66 * follow, 1.18, 1.31]
        wide = true
      } else if (cut === 2435.29) {
        eye = [3.97, 2.14, 5.39]
        aim = [5.73, 1.15, 0.36]
        fov = 52
        wide = true
      } else if (cut === 2455) {
        eye = [12.42, 1.79, 1.34]
        aim = [8.8, 1.31, 0.61]
        fov = 41
        if (t >= 2500) focus = guo
      }
    }
  }
  if (n === 5) props.door = 0
  for (const [name, track] of Object.entries(routes[n] ?? {})) cast[name] = { ...cast[name], ...track(t) }
  const speakers = cue?.speaker === '众人' ? Object.keys(cast) : (cue?.speaker.split('、') ?? [])
  return { cast, cut, eye, aim, fov, props, wide, focus, impact, cue, speakers, talking }
}
