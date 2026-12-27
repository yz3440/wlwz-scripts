// Unmatched broadcast cards remain untagged on disk. The playback ID is
// explicitly separate from screenplay line numbers. Text guards against a
// shifted card after an alignment update. These are inferred performances.
const inserts = {
  7: { 755: [18, '郭芙蓉', '啊'] },
  8: { 831: [16, '李大嘴', '扔哪儿了'] },
  10: {
    1: [1, '路人', '给'],
    189: [5, '李大嘴', '是是是'],
    199: [5, '燕小六', '师父'],
    203: [5, '燕小六', '师父'],
    246: [6, '燕小六', '师父'],
    276: [7, '燕小六', '喝酒了'],
    282: [7, '白展堂', '壮胆'],
    288: [7, '燕小六', '不疼啊'],
    335: [8, '画外音', '来人呐 救命啊 有人抢劫'],
    396: [9, '邢育森', '六子'],
    397: [9, '白展堂、佟湘玉', '小六 小六子'],
    710: [18, '吕秀才', '别倒 别倒'],
    774: [19, '白展堂', '对'],
    843: [20, '佟湘玉', '啊'],
    865: [20, '佟湘玉', '大嘴'],
    866: [20, '佟湘玉', '叫你 快'],
    879: [20, '佟湘玉', '是齁死的 不是撑死的'],
    883: [20, '郭芙蓉', '排山倒海'],
    924: [20, '李大嘴', '撑死的'],
  },
}
const t = '佟湘玉',
  b = '白展堂',
  g = '郭芙蓉',
  l = '吕秀才',
  d = '李大嘴',
  m = '莫小贝'
const company = [b, l, g, d],
  staff = [t, b, l, g],
  kitchen = [b, g, d]
const chorus = {
  8: {
    964: [b, t, l, m],
    966: [b, t, l, m],
    1020: [b, d, l, g, m],
    1035: [t, b, d, l, m],
    1038: [t, b, d, l, m],
    1074: [t, b, d, l, m],
  },
  9: {
    40: staff,
    253: staff,
    323: [g, l, d],
    349: company,
    512: [b, g, d],
    560: company,
    566: company,
    587: company,
  },
  10: {
    78: staff,
    90: staff,
    100: [t, g, b, l, d],
    152: [t, l, d, g],
    329: [t, b, g, l],
    387: staff,
    392: staff,
    394: staff,
    423: [b, t, g, l],
    457: kitchen,
    465: company,
    467: kitchen,
    624: company,
    627: company,
    629: company,
    631: company,
    642: company,
    652: kitchen,
    655: [b, l, d],
    856: [t, b, d, g, l],
    863: [t, b, d, g, l],
  },
}
export function broadcastCard(ep, index, text) {
  const card = inserts[ep]?.[index]
  if (!card || card[2] !== text) throw Error(`Unresolved broadcast card ${ep}/${index} ${text}`)
  const [n, speaker] = card
  return {
    n,
    cue: {
      text,
      speaker,
      l: 0,
      id: `ep${ep}-s${n}-u${index}`,
      script: text,
      direction: speaker === '画外音' ? '画外音' : '',
      reactions: [],
    },
  }
}

export function broadcastCast(ep, index, cue) {
  if (ep < 7) return cue
  cue.speaker = cue.speaker.replaceAll(' ', '').replace('吕白李', [l, b, d].join('、'))
  if (cue.speaker === '众人') {
    cue.cast = chorus[ep]?.[index]
    if (!cue.cast) throw Error('Missing chorus at ' + ep + '/' + index)
  }
  return cue
}
