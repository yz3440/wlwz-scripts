// Broadcast seconds. Cast order selects a formation. A route replaces a mark,
// never a person. Views and actions may span as many dialogue turns as needed.
const bai = '白展堂',
  guo = '郭芙蓉',
  tong = '佟湘玉',
  li = '李大嘴',
  lu = '吕秀才',
  bei = '莫小贝',
  xing = '邢育森',
  zhu = '朱先生',
  mother = '大嘴娘',
  yan = '慕容嫣',
  zhan = '展红绫',
  yang = '杨蕙兰',
  father = '蕙兰父',
  villain = '上官云顿'

export const scores = {
  3: {
    wardrobe: { 郭芙蓉: 'maid', 莫小贝: 'school' },
    1: {
      cast: '郭芙蓉 莫小贝 佟湘玉 吕秀才 李大嘴 白展堂 邢育森',
      actions: [
        [guo, 'reach', 0, 6],
        [bei, 'lookDown', 0, 11],
        [tong, 'lean', 145, 157, 0.24],
      ],
      paths: {
        邢育森: [
          [8.42, 0.79, -1.5],
          [70, 75, [2.42, 1.56, -0.98]],
        ],
      },
      items: [{ kind: 'bones', carrier: guo, offset: [0, 1, 0.46], end: 8 }],
      views: [
        [0.92, 4.2, guo, 'insert'],
        [144, 150, tong, 'close'],
      ],
      evidence: [
        [1.22, '小郭掷骨头'],
        [157, '掌柜转身上楼'],
      ],
    },
    2: {
      cast: '郭芙蓉 莫小贝 佟湘玉',
      door: [196.75, 0.68],
      paths: {
        佟湘玉: [
          [11.23, -10.39, 1.57],
          [197.45, 200.45, [15.06, -10.39, 0.8]],
        ],
      },
      actions: [
        [guo, 'reach', 169, 191],
        [bei, 'crouch', 189, 193],
        [tong, 'knock', 193.2, 193.65],
        [bei, 'reach', 320, 329],
      ],
      views: [
        [192, 197.5, tong, 'medium', -0.31],
        [197.5, 201, tong, 'two', 1.57],
        [319, 327, bei, 'two'],
      ],
      items: [
        { kind: 'bones', carrier: guo, end: 191 },
        { kind: 'satchel', carrier: bei, offset: [-0.17, 0.74, 0.22], start: 318 },
      ],
      evidence: [
        [170.7, '两人隔着骨头相对而坐'],
        [197.3, '推门进'],
        [365, '小贝答应上学'],
      ],
    },
    3: {
      cast: '莫小贝 佟湘玉 郭芙蓉 白展堂 吕秀才 李大嘴',
      actions: [
        [bei, 'reach', 370, 383],
        [guo, 'point', 428, 437],
      ],
      items: [
        { kind: 'satchel', at: [0.47, 0.95, 0.5] },
        { kind: 'book', at: [1.31, 0.98, 0.25] },
      ],
      evidence: [[371.3, '桌边拆礼物']],
    },
    4: {
      cast: '郭芙蓉 佟湘玉 李大嘴 白展堂 吕秀才 莫小贝',
      actions: [
        [tong, 'reach', 445, 468],
        [lu, 'crouch', 533, 546],
        [guo, 'flinch', 450, 452],
      ],
      paths: {
        吕秀才: [
          [-3.93, 0.91, -1.35],
          [537, 541, [-3.97, -0.37, -1.36]],
        ],
      },
      views: [[534, 543, lu, 'medium', 1.21]],
      evidence: [[554.6, '掌柜找上柜台里的秀才']],
    },
    5: {
      cast: '吕秀才 白展堂 郭芙蓉 莫小贝 佟湘玉',
      paths: {
        吕秀才: [
          [-1.01, -5.6, 0],
          [561, 564, [-1.01, -3.17, 0.14]],
          [565, 568, [0.07, -2.03, 0.08]],
        ],
      },
      actions: [
        [lu, 'reach', 561, 564],
        [bai, 'smile', 648, 653],
      ],
      views: [[561, 569, lu, 'two']],
      evidence: [[562.78, '书童抱拳现身']],
    },
    6: {
      cast: '白展堂 吕秀才 郭芙蓉 李大嘴 佟湘玉 莫小贝',
      outfit: { 白展堂: 'monkey' },
      actions: [
        [bai, 'crouch', 658, 662],
        [lu, 'flinch', 662, 664],
        [guo, 'flinch', 662, 664],
        [bai, 'point', 698, 703],
      ],
      views: [
        [659, 666, bai, 'two'],
        [700, 707, tong, 'two'],
      ],
      evidence: [[703.32, '后院猴王装扮']],
    },
    7: {
      cast: '白展堂 食客甲 食客乙 佟湘玉 郭芙蓉 吕秀才 邢育森 莫小贝',
      outfit: { 白展堂: 'monkey' },
      paths: { 白展堂: ['landing', [760, 767, 'foot'], [767, 769, [0.22, -2.17, 0.1]]] },
      actions: [
        [guo, 'reach', 774, 818],
        [lu, 'lookDown', 776, 820],
        [bai, 'point', 834, 842],
      ],
      items: [
        { kind: 'book', at: [0.13, 0.96, 0.45] },
        { kind: 'satchel', at: [-0.82, 0.97, 0.22] },
      ],
      views: [
        [758, 769, bai, 'stairs', 0.79],
        [880, 885, tong, 'two'],
      ],
      evidence: [
        [765.9, '悟空下楼'],
        [882.98, '掌柜在案旁商量'],
      ],
    },
    8: {
      cast: '吕秀才 白展堂 佟湘玉 郭芙蓉 李大嘴 莫小贝',
      outfit: { 白展堂: 'monkey' },
      paths: {
        莫小贝: [
          [11.37, -10.39, -1.54],
          [1051, 1054, [8.26, -10.99, -1.18]],
        ],
      },
      actions: [
        [li, 'reach', 1000, 1022],
        [tong, 'reach', 1127, 1141],
      ],
      views: [
        [1051, 1055, bei, 'two'],
        [1132, 1141, tong, 'medium'],
      ],
      evidence: [
        [1070.94, '老白仍戴金箍'],
        [1140.6, '掌柜抱着小贝'],
      ],
    },
    9: {
      cast: '佟湘玉 莫小贝 郭芙蓉 白展堂 李大嘴 吕秀才',
      actions: [
        [tong, 'reach', 1145, 1156],
        [bai, 'reach', 1180, 1191],
        [tong, 'lean', 1210, 1219, 0.25],
      ],
      paths: {
        莫小贝: [
          [0.88, 1.62, -0.64],
          [1168, 1171, [3.89, 1.37, 1.55]],
          [1171, 1176, [8.74, 0.78, 1.57]],
        ],
      },
      items: [{ kind: 'satchel', carrier: bei, offset: [0, 0.72, -0.21] }],
      evidence: [[1145.66, '送小贝出门']],
    },
    10: {
      cast: '吕秀才 李大嘴',
      paths: {
        吕秀才: [
          [-0.63, 0, 0.25],
          [1229, 1231, [-0.63, 1.13, 0.6]],
          [1231, 1234, [1.9, 1.13, 1.4]],
          [1234, 1236, [1.92, 0, -0.45]],
        ],
      },
      actions: [
        [lu, 'sit', 1219, 1229],
        [li, 'sit', 1219, 1246],
        [li, 'lean', 1221, 1226, 0.31],
        [li, 'reach', 1232, 1246],
        [lu, 'sit', 1236.1, 1246],
      ],
      items: [
        { kind: 'bench', at: [0.6, 0, 0] },
        { kind: 'sack', at: [-0.55, 0.48, -0.23], start: 1229 },
        { kind: 'book', carrier: lu, offset: [0, 1.01, 0.45] },
      ],
      views: [
        [1219, 1230, li, 'master', 0],
        [1230, 1236, lu, 'two', 0],
        [1236, 1246, li, 'master', 0],
      ],
      evidence: [
        [1223, '大嘴倚着读书人'],
        [1235, '换成麻袋靠枕'],
      ],
    },
    11: {
      cast: '佟湘玉 吕秀才 白展堂 李大嘴 莫小贝 郭芙蓉',
      actions: [
        [lu, 'point', 1287, 1291],
        [bai, 'reach', 1290, 1295],
      ],
      paths: {
        莫小贝: [
          [8.9, 0.81, -1.57],
          [1343, 1348, [3.16, 0.24, -1.2]],
        ],
      },
      views: [[1343, 1348, bei, 'two']],
      evidence: [[1373.4, '众人涌向楼梯']],
    },
    12: {
      cast: '朱先生 佟湘玉 白展堂 吕秀才 莫小贝 郭芙蓉 李大嘴',
      actions: [
        [zhu, 'lookDown', 1375, 1381],
        [lu, 'lean', 1511, 1523, 0.17],
      ],
      items: [{ kind: 'book', carrier: zhu }],
      evidence: [[1482, '朱先生坐在桌旁']],
    },
    13: {
      cast: '吕秀才 李大嘴 郭芙蓉 白展堂',
      paths: {
        吕秀才: [
          [3.06, -9.38, 0.16],
          [1654, 1657, [2.61, -9.56, -0.5]],
          [1668, 1671, [1.57, -10.28, -0.34]],
          [1671, 1675, [2.16, -11.78, 1.56]],
          [1675, 1678, [3.8, -11.73, 1.58]],
        ],
        李大嘴: [[4.68, -9.94, -0.66]],
        白展堂: [[1.39, -8.93, 1.11]],
      },
      actions: [
        [lu, 'lean', 1595, 1603, 0.3],
        [lu, 'crouch', 1656, 1667],
        [bai, 'reach', 1655, 1666],
        [li, 'reach', 1657, 1668],
      ],
      views: [
        [1653, 1668, lu, 'master'],
        [1668, 1679, lu, 'two', 0],
      ],
      evidence: [[1666.12, '井边拉住秀才']],
    },
    14: {
      cast: '吕秀才 郭芙蓉 莫小贝 佟湘玉',
      actions: [
        [lu, 'lean', 1731, 1745, 0.63],
        [guo, 'reach', 1760, 1764],
      ],
      items: [{ kind: 'book', carrier: bei }],
      evidence: [[1732.66, '秀才伏案']],
    },
    15: {
      cast: '白展堂 吕秀才 莫小贝 郭芙蓉 佟湘玉 李大嘴',
      actions: [
        [bei, 'point', 1892, 1895],
        [lu, 'lookDown', 1939, 1946],
      ],
      items: [{ kind: 'book', at: [0.38, 0.97, 0.33] }],
      evidence: [[1945.48, '秀才低头动笔']],
    },
    16: {
      cast: '吕秀才 李大嘴 白展堂 郭芙蓉 客人 朱先生',
      paths: {
        朱先生: [
          [8.75, 0.86, -1.52],
          [1996, 2000, [3.2, 0.54, -1.27]],
          [2083, 2088, [8.62, 0.86, 1.57]],
        ],
      },
      actions: [
        [zhu, 'lean', 1999, 2088, 0.19],
        [bai, 'reach', 1947, 1954],
        [li, 'reach', 1947, 1954],
      ],
      items: [{ kind: 'book', carrier: lu, end: 1996 }],
      views: [
        [1996, 2002, zhu, 'two'],
        [2083, 2088, zhu, 'two'],
      ],
      evidence: [
        [1948.5, '传阅帮规'],
        [2017.9, '朱先生负伤来访'],
      ],
    },
    17: {
      cast: '白展堂 李大嘴 吕秀才 郭芙蓉 莫小贝',
      actions: [
        [lu, 'point', 2155, 2158],
        [bai, 'lookDown', 2140, 2148],
      ],
      evidence: [[2102.18, '众人围在石磨旁']],
    },
    18: {
      cast: '朱先生 佟湘玉 白展堂 吕秀才 郭芙蓉 李大嘴',
      paths: {
        朱先生: [
          [8.74, 0.78, -1.49],
          [2192, 2197, [3.15, 0.19, -1.21]],
        ],
      },
      actions: [
        [zhu, 'smile', 2192, 2204],
        [lu, 'recoil', 2302, 2308],
      ],
      views: [
        [2192, 2198, zhu, 'two'],
        [2277, 2279, li, 'two'],
      ],
      evidence: [[2193.34, '先生从门口进来']],
    },
    19: {
      cast: '吕秀才 白展堂 莫小贝 李大嘴 佟湘玉 郭芙蓉',
      paths: {
        吕秀才: [
          [0.03, 0.44, 0.24, 0.92],
          [2321, 2321.55, [-0.38, 1.22, 0.64, 0.76]],
          [2321.55, 2322, [-0.5, 1.66, 0.64, 0]],
        ],
        佟湘玉: ['landing', [2321, 2327, 'foot'], [2327, 2329, [-1.3, -0.92, 0.47]]],
      },
      actions: [
        [lu, 'reach', 2314, 2321],
        [bai, 'reach', 2318, 2323],
        [bai, 'crouch', 2336, 2346],
        [li, 'reach', 2373, 2390],
        [lu, 'reach', 2470, 2484],
      ],
      items: [{ kind: 'scroll', carrier: lu, start: 2470 }],
      views: [
        [2314, 2323, lu, 'master'],
        [2323, 2328, tong, 'stairs'],
        [2470, 2484, lu, 'insert'],
      ],
      evidence: [
        [2317.38, '秀才站在大桌上'],
        [2416.36, '大嘴给老白揉肩'],
      ],
    },
  },
  4: {
    wardrobe: { 郭芙蓉: 'green', 佟湘玉: 'peach' },
    1: {
      cast: '李大嘴 吕秀才 郭芙蓉 佟湘玉 白展堂 莫小贝',
      paths: {
        李大嘴: [
          [-0.69, -5.57, 0],
          [2, 4, [0.78, -2.24, 0.31]],
        ],
        佟湘玉: ['landing', [5, 10, 'foot']],
      },
      actions: [
        [li, 'point', 5, 12],
        [lu, 'flinch', 3, 6],
      ],
      views: [
        [2, 4, lu, 'two'],
        [5, 10, tong, 'stairs'],
        [17, 19, bei, 'two'],
      ],
      evidence: [[14.24, '众人围着账桌']],
    },
    2: {
      cast: '白展堂 莫小贝 佟湘玉 郭芙蓉 吕秀才 李大嘴',
      paths: {
        白展堂: [[2.72, -9.46, 0.79]],
        莫小贝: [[3.99, -9.74, -0.83]],
        郭芙蓉: [
          [0.93, -9.62, 1.57],
          [55, 57, [1.64, -9.56, 1.12]],
        ],
      },
      actions: [
        [bai, 'point', 43, 45],
        [guo, 'reach', 58, 66],
      ],
      views: [[35, 44, bai, 'two']],
      evidence: [
        [35.94, '后院开场'],
        [195.92, '众人看向里脊'],
      ],
    },
    3: {
      cast: '李大嘴 大嘴娘 佟湘玉 郭芙蓉 白展堂 吕秀才 莫小贝',
      paths: {
        李大嘴: [
          [8.63, 0.2, -1.44],
          [200, 206, [3.31, 0.03, -1.1]],
        ],
        大嘴娘: [
          [8.77, 1.39, -1.57],
          [200, 206, [3.6, 1.39, -0.94]],
        ],
      },
      actions: [
        [li, 'reach', 199, 208],
        [mother, 'point', 301, 304],
      ],
      views: [
        [199, 207, mother, 'master'],
        [262, 264, lu, 'two'],
      ],
      evidence: [[198.78, '众人一字排开迎客']],
    },
    4: {
      cast: '李大嘴 吕秀才 郭芙蓉 佟湘玉 白展堂',
      actions: [
        [li, 'reach', 338, 345],
        [lu, 'flinch', 338, 344],
      ],
      evidence: [[337.94, '大嘴把秀才拉到院里']],
    },
    5: {
      cast: '大嘴娘 李大嘴 白展堂 佟湘玉 莫小贝 吕秀才',
      actions: [
        [li, 'crouch', 381, 396],
        [li, 'reach', 382, 404],
        [mother, 'sit', 381, 399],
      ],
      items: [{ kind: 'bench', at: [-0.5, 0, 1.66], end: 399 }],
      evidence: [[382.74, '抬轿的横杠']],
    },
    6: {
      cast: '白展堂 大嘴娘 李大嘴 吕秀才 莫小贝 佟湘玉',
      actions: [
        [bai, 'flinch', 509, 512],
        [mother, 'point', 560, 565],
        [bei, 'smile', 610, 620],
      ],
      evidence: [[561.44, '大嘴娘伸指比划']],
    },
    7: {
      cast: '大嘴娘 李大嘴',
      paths: {
        大嘴娘: [[-2.64, -15.06, 0, 4.03]],
        李大嘴: [
          [-4.35, -14.43, 0.78, 3.36],
          [679, 680, [-4.67, -13.6, 0.83, 3.36]],
        ],
      },
      actions: [
        [mother, 'bed', 629, 705],
        [mother, 'recline', 629, 648, 1, 1],
        [mother, 'reach', 646, 655],
        [li, 'reach', 629, 641],
        [li, 'crouch', 679, 685],
        [mother, 'point', 690, 701],
      ],
      views: [
        [630, 641, mother, 'bedside', -0.6],
        [646, 650, mother, 'medium', -0.62],
        [650, 653.55, mother, 'close', -0.52],
        [653.55, 655.2, li, 'medium', 0.76],
        [680, 686, li, 'medium'],
      ],
      evidence: [
        [631.1, '窗下榻边照料母亲'],
        [652, '母亲已起身'],
      ],
    },
    8: {
      cast: '佟湘玉 白展堂 吕秀才 莫小贝 郭芙蓉',
      paths: { 郭芙蓉: ['foot', [721, 724, 'turn'], [740, 743, 'foot']] },
      actions: [
        [lu, 'lean', 756, 760, 0.28],
        [guo, 'point', 724, 728],
      ],
      views: [
        [721, 727, guo, 'stairs'],
        [740, 744, guo, 'stairs'],
      ],
      evidence: [[754, '众人捂耳']],
    },
    9: {
      cast: '李大嘴 大嘴娘 白展堂 佟湘玉 吕秀才 郭芙蓉',
      paths: {
        郭芙蓉: [
          'passage',
          [1011, 1014, 'inside'],
          [1014, 1016, [-5.58, -11.2, 0.65, 3.36]],
          [1038, 1040, [-3.31, -11.3, 3.14, 3.36]],
          [1040, 1042, [-3.31, -9.32, 0, 3.36]],
        ],
      },
      actions: [
        [mother, 'crouch', 794, 801],
        [bai, 'reach', 796, 803],
        [li, 'reach', 796, 803],
        [lu, 'point', 898, 905],
        [guo, 'reach', 1011, 1034],
        [mother, 'reach', 1028, 1035],
        [li, 'recoil', 1049, 1050],
      ],
      items: [
        { kind: 'bowl', carrier: guo, start: 1011, end: 1028 },
        { kind: 'bowl', carrier: mother, start: 1028, end: 1036 },
      ],
      views: [
        [795, 803, mother, 'two'],
        [1011, 1014, guo, 'medium', 0],
        [1014, 1018, guo, 'medium', 0.7],
        [1028, 1035, mother, 'medium'],
      ],
      evidence: [
        [800, '搀扶大嘴娘'],
        [923, '母子并排在茶桌前'],
        [1030.6, '大嘴娘尝粥'],
      ],
    },
    10: {
      cast: '李大嘴 郭芙蓉 吕秀才 莫小贝 白展堂 佟湘玉',
      actions: [
        [li, 'reach', 1100, 1107],
        [guo, 'reach', 1100, 1109],
        [li, 'recoil', 1151, 1155],
        [li, 'lean', 1201, 1207, 0.36],
      ],
      items: [{ kind: 'bowl', carrier: guo, end: 1159 }],
      evidence: [[1153.46, '大嘴背对众人']],
    },
    11: {
      cast: '李大嘴 莫小贝 郭芙蓉',
      paths: {
        莫小贝: [
          [0.63, -0.35, 0],
          [1232, 1236, [0.63, -0.35, 0, 0.64]],
          [1236, 1238, [2.65, 0.02, 1.56, 0]],
        ],
        郭芙蓉: [
          [-1.88, -0.25, 0.88],
          [1215, 1218, [-5, -0.1, -1.5]],
        ],
      },
      actions: [
        [li, 'reach', 1218, 1231],
        [li, 'lean', 1221, 1228, 0.52],
        [bei, 'crouch', 1207, 1220],
        [bei, 'crouch', 1223, 1233],
        [li, 'lean', 1236, 1240, 0.95],
      ],
      items: [{ kind: 'vat', at: [0.63, 0, 0.12] }],
      views: [
        [1207, 1220, li, 'master', 0],
        [1220, 1236, bei, 'two', 0],
        [1236, 1247, li, 'master', 0],
      ],
      evidence: [
        [1221, '小贝从缸中探头'],
        [1235, '小贝翻出缸'],
      ],
    },
    12: {
      cast: '郭芙蓉 白展堂 莫小贝',
      actions: [
        [bai, 'lookDown', 1249, 1260],
        [guo, 'smile', 1320, 1324],
      ],
      items: [{ kind: 'lamp', at: [0.45, 0.94, 0.2] }],
      evidence: [[1255.1, '夜里围着油灯']],
    },
    13: {
      cast: '白展堂 李大嘴 佟湘玉 郭芙蓉 大嘴娘 邢育森',
      actions: [
        [bai, 'reach', 1427, 1445],
        [li, 'reach', 1391, 1410],
      ],
      items: [
        { kind: 'cup', carrier: bai, start: 1420, end: 1450 },
        { kind: 'satchel', carrier: li, end: 1410 },
      ],
      evidence: [[1476, '老白与大嘴在桌边']],
    },
    14: {
      cast: '邢育森 白展堂 大嘴娘 李大嘴 郭芙蓉',
      actions: [
        [guo, 'reach', 1607, 1617],
        [xing, 'point', 1566, 1570],
      ],
      evidence: [[1561.78, '老邢立于门外']],
    },
    15: {
      cast: '大嘴娘 李大嘴 佟湘玉 白展堂 郭芙蓉 吕秀才 莫小贝',
      actions: [
        [guo, 'reach', 1624, 1637],
        [mother, 'point', 1729, 1731],
        [li, 'recoil', 1730, 1732],
        [li, 'crouch', 1731, 1737],
      ],
      evidence: [[1625, '后景楼梯与前景灯桌']],
    },
    16: {
      cast: '白展堂 大嘴娘 李大嘴 佟湘玉',
      items: [{ kind: 'tiles', at: [0.39, 0.96, 0.55] }],
      actions: [
        [mother, 'reach', 1769, 1783],
        [bai, 'reach', 1788, 1802],
        [bai, 'lean', 1915, 1922, 0.62],
      ],
      evidence: [[1761.26, '四人牌局']],
    },
    17: {
      cast: '白展堂 大嘴娘 李大嘴 佟湘玉 郭芙蓉 吕秀才',
      items: [{ kind: 'tiles', at: [0.39, 0.96, 0.55] }],
      actions: [
        [mother, 'reach', 1942, 1949],
        [bai, 'reach', 1972, 1976],
        [guo, 'smile', 1991, 1997],
      ],
      evidence: [[1973, '天亮牌局未散']],
    },
    18: {
      cast: '大嘴娘 白展堂 李大嘴 佟湘玉 郭芙蓉 吕秀才',
      actions: [
        [mother, 'reach', 2046, 2056],
        [bai, 'reach', 2045, 2058],
        [bai, 'lookDown', 2060, 2065],
        [mother, 'point', 2080, 2081],
        [bai, 'flinch', 2085, 2088],
        [bai, 'point', 2168, 2171],
        [bai, 'smile', 2250, 2268],
        [li, 'lean', 2280, 2285, 0.32],
      ],
      items: [
        { kind: 'cup', carrier: mother, start: 2044, end: 2056 },
        { kind: 'cup', carrier: bai, start: 2044, end: 2061 },
        { kind: 'dice', at: [0.13, 0.98, 0.7], start: 2056, end: 2286 },
        { kind: 'cup', carrier: bai, start: 2241, end: 2250 },
      ],
      views: [
        [2045, 2054, mother, 'two'],
        [2054, 2061, bai, 'insert'],
        [2166, 2172, bai, 'close'],
        [2250, 2255, bai, 'insert'],
        [2279, 2286, li, 'medium'],
      ],
      evidence: [
        [2025.22, '老白站起定规矩'],
        [2250.2, '揭开骰盅'],
        [2506.92, '众人送别'],
      ],
    },
  },
  5: {
    wardrobe: { 郭芙蓉: 'jade', 佟湘玉: 'crimson', 白展堂: 'stripe' },
    1: {
      cast: '吕秀才 李大嘴 佟湘玉 郭芙蓉 白展堂 邢育森 米铺伙计 慕容嫣',
      paths: {
        白展堂: [
          [8.7, 0.73, -1.5],
          [14, 19, [3.36, 0.21, -1.28]],
        ],
        慕容嫣: [
          [10.09, -0.12, -1.5],
          [208, 213, [4.53, -0.23, -1.06]],
        ],
      },
      actions: [
        [lu, 'lookDown', 1, 19],
        [li, 'lookDown', 1, 19],
        [tong, 'reach', 20, 23],
        [bai, 'flinch', 70, 72],
        [yan, 'reach', 236, 249],
      ],
      items: [
        { kind: 'scroll', at: [0.09, 1.29, 1.76], end: 22 },
        { kind: 'apple', carrier: bai, start: 13, end: 71, flight: [68, 69, [2.16, 0.98, 0.61], 0.21] },
      ],
      views: [
        [1.8, 6, lu, 'insert'],
        [14, 20, bai, 'two'],
        [208, 215, yan, 'two'],
      ],
      evidence: [
        [2.1, '通缉画像'],
        [341, '慕容嫣挡住老白'],
      ],
    },
    2: {
      cast: '邢育森 佟湘玉 李大嘴 吕秀才 郭芙蓉',
      actions: [
        [xing, 'point', 348, 364],
        [tong, 'lean', 364, 367, 0.21],
      ],
      items: [{ kind: 'book', at: [0.05, 0.96, 0.41] }],
      evidence: [[362.18, '老邢拿小棍分析案情']],
    },
    3: {
      cast: '白展堂 慕容嫣',
      actions: [
        [yan, 'point', 381, 385],
        [bai, 'reach', 401, 408],
        [yan, 'reach', 405, 415],
      ],
      items: [{ kind: 'cuffs', carrier: bai, offset: [0, 0.89, 0.39], start: 405 }],
      views: [
        [381, 388, yan, 'medium'],
        [401, 408, bai, 'two'],
      ],
      evidence: [
        [381.26, '两人在屏风和多宝格前'],
        [404, '两人起身纠缠'],
        [490, '茶桌与手铐'],
      ],
    },
    4: {
      cast: '白展堂 展红绫',
      outfit: { 白展堂: 'white' },
      actions: [
        [zhan, 'point', 514, 519],
        [bai, 'point', 575, 581],
        [zhan, 'recoil', 580, 582],
      ],
      items: [{ kind: 'sword', carrier: zhan, start: 511 }],
      views: [[505, 517, zhan, 'master', 0]],
      evidence: [[516.62, '屋顶暗夜对峙']],
    },
    5: {
      cast: '白展堂 慕容嫣 佟湘玉',
      guestDoor: [0, [663.26, 663.97, 1], [693.2, 694.1, 0]],
      paths: {
        佟湘玉: [
          'passage',
          [661.2, 665, 'inside'],
          [665, 668, [-3.35, -12.35, 2.7, 3.36]],
          [689, 691, 'inside'],
          [691, 693, 'threshold'],
        ],
      },
      actions: [
        [bai, 'reach', 650, 659],
        [bai, 'flinch', 665, 667],
        [yan, 'smile', 677, 681],
        [tong, 'lean', 695, 708, 0.14],
      ],
      items: [
        { kind: 'cuffs', carrier: bai, offset: [0, 0.87, 0.33] },
        { kind: 'bowl', at: [-3.49, 4.32, -13.77] },
      ],
      views: [
        [650, 658, yan, 'medium'],
        [664.4, 668, tong, 'two', 3.14],
        [678, 685, tong, 'group', 3.14],
        [690, 693, tong, 'two', 3.14],
        [704, 708, bai, 'medium'],
      ],
      evidence: [
        [651.6, '窗下茶桌嗑瓜子'],
        [665, '掌柜推门进'],
        [683, '掌柜站在两人中间'],
        [690, '掌柜离开'],
      ],
    },
    6: {
      cast: '白展堂 展红绫',
      outfit: { 白展堂: 'white' },
      paths: {
        白展堂: [
          [-0.68, 0, 1.03, 6.5],
          [709, 713, [-2.11, 0, 1, 6.5]],
          [726, 730, [-0.56, 0, 1.32, 6.5]],
          [821, 824, [-2.94, 0, -1.58, 6.5]],
          [825, 827, [-1.07, 0, 1.26, 6.5]],
          [828, 832, [-6.72, 0, -1.57, 6.5]],
        ],
      },
      actions: [
        [zhan, 'crouch', 727, 733],
        [zhan, 'reach', 733, 738],
        [bai, 'flinch', 736, 739],
        [bai, 'reach', 824, 827],
      ],
      items: [
        { kind: 'cuffs', carrier: bai, start: 736, end: 798 },
        { kind: 'mirror', carrier: bai, start: 824, end: 828 },
      ],
      views: [
        [709, 714, bai, 'master', 0],
        [726, 736.9, zhan, 'group', 0],
        [736.9, 740, bai, 'insert'],
        [823, 832, zhan, 'master', 0],
      ],
      evidence: [
        [709.18, '屋脊追逐'],
        [736.4, '反手上铐'],
      ],
    },
    7: {
      cast: '白展堂 慕容嫣',
      items: [{ kind: 'scroll', carrier: bai, start: 838 }],
      actions: [[bai, 'reach', 838, 842]],
      views: [[838, 842, bai, 'insert']],
      evidence: [[841.12, '举起缉盗指南']],
    },
    8: {
      cast: '展红绫 白展堂',
      outfit: { 白展堂: 'white' },
      actions: [
        [bai, 'point', 858, 864],
        [zhan, 'freeze', 863, 885],
      ],
      items: [{ kind: 'book', carrier: bai }],
      views: [[860, 866, bai, 'two', 0]],
      evidence: [[863.32, '屋脊双人远景']],
    },
    9: {
      cast: '白展堂 慕容嫣 佟湘玉 李大嘴 郭芙蓉 吕秀才 莫小贝',
      paths: {
        佟湘玉: ['threshold', [929, 930.5, 'inside'], [930.5, 931.5, [-3.34, -12.39, 0.35, 3.36]]],
        李大嘴: [
          'passage',
          [930, 933, 'inside'],
          [933, 934, [-4.64, -11.25, 0.85, 3.36]],
          [934, 935, [-4.64, -12.42, 0.85, 3.36]],
        ],
      },
      actions: [
        [yan, 'reach', 885, 891],
        [tong, 'reach', 934, 944],
        [guo, 'crouch', 954, 958],
        [li, 'reach', 949, 956],
        [bai, 'smile', 965, 972],
      ],
      items: [
        { kind: 'cuffs', carrier: bai, end: 893 },
        { kind: 'cuffs', at: [-3.61, 4.33, -13.85], start: 893 },
      ],
      views: [
        [885, 894, yan, 'insert'],
        [932, 937, bai, 'master', 0],
        [949, 955, guo, 'medium'],
      ],
      evidence: [
        [885.62, '解开手铐'],
        [934, '众人涌向茶桌'],
      ],
    },
    10: {
      cast: '邢育森 米铺伙计 佟湘玉 吕秀才 李大嘴 郭芙蓉 白展堂 慕容嫣',
      actions: [
        [xing, 'crouch', 1058, 1062],
        [xing, 'reach', 1062, 1074],
        ['米铺伙计', 'flinch', 1061, 1064],
      ],
      items: [{ kind: 'sack', at: [9, 0.01, -0.53] }],
      evidence: [[1061.18, '门口截住运米人']],
    },
    11: {
      cast: '白展堂 展红绫 邢育森',
      outfit: { 白展堂: 'white' },
      paths: {
        白展堂: [
          [-0.68, 0, 1, 6.5],
          [1180, 1184, [-6.8, 0, -1.57, 6.5]],
        ],
        邢育森: [[9.08, 0.8, 1.46]],
      },
      sets: [[1218, '客栈门口']],
      actions: [
        [bai, 'point', 1175, 1177],
        [zhan, 'freeze', 1175, 1180],
        [zhan, 'lookDown', 1193, 1210],
        [xing, 'crouch', 1220, 1224],
      ],
      items: [
        { kind: 'scroll', carrier: zhan, start: 1193, end: 1218 },
        { kind: 'scroll', carrier: xing, start: 1221 },
      ],
      views: [
        [1173, 1184, zhan, 'two', 0],
        [1193, 1218, zhan, 'medium'],
        [1218, 1231.7, xing, 'medium'],
      ],
      evidence: [
        [1196.6, '展开书里的纸条'],
        [1229.92, '老邢举头喊话'],
      ],
    },
    12: {
      cast: '李大嘴 莫小贝',
      actions: [
        [li, 'dance', 1232, 1237],
        [bei, 'dance', 1232, 1237],
        [li, 'point', 1236, 1239],
        [bei, 'reach', 1243, 1247],
        [li, 'recoil', 1246, 1248],
      ],
      paths: {
        李大嘴: [
          [-0.63, 0, 0.12],
          [1246, 1249, [-5, 0, -1.57]],
        ],
        莫小贝: [
          [0.63, 0, -0.14],
          [1246, 1249, [-3.85, 0, -1.57]],
        ],
      },
      items: [{ kind: 'rack', at: [1.18, 0, -0.52] }],
      views: [
        [1231.7, 1246, bei, 'master', 0],
        [1246, 1258, li, 'two', 0],
      ],
      evidence: [
        [1233, '同步举手练功'],
        [1245, '小贝去捅大嘴的腰'],
      ],
    },
    13: {
      cast: '莫小贝 郭芙蓉',
      actions: [
        [bei, 'reach', 1260, 1278],
        [guo, 'reach', 1260, 1285],
      ],
      items: [
        { kind: 'lamp', at: [17, 0.43, -8.61] },
        { kind: 'cranes', at: [16.61, 0.65, -8.65] },
      ],
      evidence: [[1262.22, '油灯边折纸鹤']],
    },
    14: {
      cast: '佟湘玉 郭芙蓉 李大嘴 吕秀才 白展堂 莫小贝',
      actions: [
        [guo, 'point', 1541, 1547],
        [bei, 'flinch', 1525, 1529],
      ],
      evidence: [[1528.28, '两人同站在门边']],
    },
    15: {
      cast: '佟湘玉 白展堂 郭芙蓉',
      paths: {
        郭芙蓉: [
          [6.11, 0, -1.57, 6.5],
          [1655, 1660, [2.07, 0, -1.1, 6.5]],
        ],
      },
      actions: [
        [tong, 'sit', 1593, 1713],
        [bai, 'sit', 1593, 1713],
        [guo, 'reach', 1655, 1712],
      ],
      items: [{ kind: 'cranes', carrier: guo, start: 1655 }],
      views: [[1655, 1662, guo, 'two', 0]],
      evidence: [[1595.78, '掌柜和老白坐在屋顶']],
    },
    16: {
      cast: '郭芙蓉 白展堂 吕秀才 李大嘴',
      paths: {
        白展堂: [
          [8.59, 0.89, -1.55],
          [1722, 1728, [0.88, 1.68, -0.58]],
        ],
      },
      actions: [[guo, 'reach', 1726, 1731]],
      views: [[1722, 1729, bai, 'two']],
      evidence: [[1723.38, '小郭冲向门口']],
    },
    17: {
      cast: '吕秀才 佟湘玉 郭芙蓉 白展堂 李大嘴 邢育森',
      actions: [
        [tong, 'reach', 1991, 2009],
        [lu, 'crouch', 1986, 2010],
        [lu, 'flinch', 1992, 1995],
      ],
      items: [{ kind: 'ring', carrier: tong, start: 1920, end: 1996 }],
      views: [[1988, 1997, lu, 'medium']],
      evidence: [[1992.5, '捧着秀才的脸吹眼睛']],
    },
    18: {
      cast: '邢育森 郭芙蓉 吕秀才 客人',
      actions: [
        [xing, 'reach', 2062, 2071],
        [guo, 'lean', 2070, 2075, 0.24],
      ],
      items: [{ kind: 'bowl', carrier: xing }],
      evidence: [[2067, '老邢端着饭碗']],
    },
    19: {
      cast: '邢育森 路人 佟湘玉 吕秀才 李大嘴 莫小贝',
      paths: {
        路人: [
          [8.75, 0.55, -1.6],
          [2126, 2130, [3.94, 0.48, -1.18]],
          [2133, 2137, [8.6, 0.79, 1.56]],
        ],
      },
      actions: [[xing, 'point', 2129, 2134]],
      views: [[2125, 2137, '路人', 'two']],
      evidence: [[2125.3, '柜台里等着客人']],
    },
    20: {
      cast: '郭芙蓉 白展堂 李大嘴 吕秀才 佟湘玉',
      outfit: { 白展堂: 'black' },
      actions: [
        [guo, 'lean', 2227, 2231, 0.48],
        [guo, 'flinch', 2231, 2234],
        [bai, 'point', 2320, 2324],
      ],
      evidence: [[2298.58, '夜行衣']],
    },
    21: {
      cast: '白展堂 邢育森 郭芙蓉',
      actions: [
        [bai, 'reach', 2371, 2386],
        [guo, 'reach', 2443, 2449],
        [xing, 'flinch', 2508, 2513],
      ],
      evidence: [[2371.54, '老白擦桌子']],
    },
  },
  6: {
    wardrobe: { 郭芙蓉: 'maid', 佟湘玉: 'peach', 莫小贝: 'school' },
    1: {
      cast: '白展堂 郭芙蓉 佟湘玉 李大嘴 莫小贝 邢育森 杨蕙兰 蕙兰父',
      paths: {
        莫小贝: [
          [-0.58, -5.6, 0],
          [11, 14, [-1.3, -0.92, 0.47]],
        ],
        杨蕙兰: [[8.28, -0.42, 1.21]],
        蕙兰父: [[8.38, 1.78, 1.98]],
        邢育森: [
          [6.74, 0.65, 1.57],
          [91, 94, [9.88, 0.63, -1.56]],
        ],
      },
      actions: [
        [bai, 'lean', 5, 28, 0.58],
        [guo, 'reach', 5, 17],
        [li, 'lookDown', 95, 100],
      ],
      views: [
        [89, 97, xing, 'two', 1.57],
        [97, 101, li, 'close'],
      ],
      evidence: [
        [5.46, '大堂开场'],
        [96.44, '蕙兰父女与邢捕头擦身'],
      ],
    },
    2: {
      cast: '李大嘴 杨蕙兰',
      items: [{ kind: 'rose', carrier: li, offset: [0, 1.52, 0.17] }],
      views: [
        [101, 113, li, 'two', 0],
        [113, 120, yang, 'two', 0],
        [120, 128, li, 'medium', 0],
      ],
      evidence: [[113.42, '暗场双人舞']],
    },
    3: {
      cast: '白展堂 蕙兰父 杨蕙兰 李大嘴',
      paths: {
        白展堂: ['foot', [137, 144, 'landing'], [144, 147, 'corner'], [147, 152, 'threshold']],
        蕙兰父: [
          [0.83, -2.3, -1.57],
          [138, 139.5, 'foot'],
          [139.5, 146.5, 'landing'],
          [146.5, 150.5, 'corner'],
        ],
        杨蕙兰: [
          [2.27, -2.31, -1.57],
          [138.8, 141.5, 'foot'],
          [141.5, 148.5, 'landing'],
        ],
      },
      views: [
        [137, 142, father, 'stairs'],
        [142, 149, yang, 'stairs', 0.7],
        [149, 152.3, li, 'close'],
      ],
      evidence: [
        [139.4, '父女走向楼梯'],
        [146, '蕙兰在阶上回望'],
      ],
    },
    4: {
      cast: '白展堂 蕙兰父 杨蕙兰 李大嘴',
      guestDoor: [1, [164, 165, 0], [230.8, 231.6, 1]],
      paths: {
        白展堂: [
          'inside',
          [152.4, 154.4, [-5.61, -11.5, 1.24, 3.36]],
          [160, 162, 'inside'],
          [162, 169, 'landing'],
          [169, 176, 'foot'],
          [176, 178, [1.6, -2.18, 0]],
          [178, 182, [4.62, -1.57, 0.74]],
        ],
        蕙兰父: [
          'threshold',
          [152.3, 154.7, 'inside'],
          [154.7, 157, [-4.67, -12.58, 0.93, 3.36]],
          [168, 170, [-4.66, -13.75, 0.87, 3.36]],
          [228, 230, [-4.66, -15.09, 0, 4.03]],
        ],
        杨蕙兰: ['passage', [152.3, 156.1, 'inside'], [156.1, 158, [-2.15, -13.68, -0.94, 3.36]]],
        李大嘴: [
          [3.21, -0.4, -1.23],
          [212, 215, 'foot'],
          [215, 221, 'landing'],
          [221, 228, 'threshold'],
          [232, 234, 'inside'],
        ],
      },
      actions: [
        [bai, 'reach', 152, 157],
        [father, 'reach', 181, 186],
        [father, 'bed', 229, 261],
        [father, 'recline', 229, 258, 1, 0.68],
        [li, 'knock', 227.8, 228.19],
      ],
      items: [{ kind: 'scroll', carrier: father, start: 181, end: 191 }],
      views: [
        [152.3, 155, bai, 'two', 2.96],
        [155, 158, yang, 'two', 2.9],
        [160, 164, bai, 'medium', 3.14],
        [227, 229, li, 'medium', 1.4],
        [229, 234, father, 'bedside', 0.85],
        [234, 239, li, 'two', 2.74],
        [239, 242, father, 'bedside', 0.84],
      ],
      evidence: [
        [153.06, '老白领客入房'],
        [156, '父女经过屏风与瓷瓶'],
        [240, '听见敲门声后在窗下躺倒'],
      ],
    },
    5: {
      cast: '佟湘玉 吕秀才 莫小贝 郭芙蓉',
      actions: [
        [lu, 'reach', 312, 320],
        [bei, 'flinch', 316, 318],
      ],
      evidence: [[318.24, '夜里在后院围住小贝']],
    },
    6: {
      cast: '李大嘴 蕙兰父 杨蕙兰 白展堂',
      paths: {
        蕙兰父: ['landing', [374.3, 377.5, 'turn'], [378, 380, [-3.31, -3.76, 0, 2.45]]],
        李大嘴: [
          'foot',
          [374.85, 377.5, [-2.13, -2.31, -1.57, 0.91]],
          [412, 414, [-2.72, -2.31, -1.57, 1.31]],
          [415.5, 419, 'foot'],
          [419, 421, [0.84, -2.31, -0.67]],
          [439, 441, [0.91, -1.12, -0.59]],
        ],
        杨蕙兰: ['corner', [430, 433, 'landing']],
        白展堂: [
          [2.26, -2.3, -1.57],
          [450, 452, 'foot'],
          [452, 455, 'turn'],
          [458, 461, 'foot'],
        ],
      },
      actions: [
        [li, 'reach', 376, 415],
        [li, 'lean', 381, 413, 0.25],
        [li, 'crouch', 416, 424],
        [bai, 'reach', 452, 466],
      ],
      items: [
        {
          kind: 'trunk',
          carrier: father,
          heavy: true,
          at: [-3.31, 4.07, -4.93],
          pick: 373.6,
          drop: 377.5,
          rest: [-3.26, 1.96, -2.29],
          end: 415,
        },
        {
          kind: 'trunk',
          carrier: li,
          heavy: true,
          at: [-3.26, 1.96, -2.29],
          pick: 415.46,
          drop: 421,
          rest: [0.15, 0.28, -2.31],
          start: 415,
          end: 450,
        },
        {
          kind: 'trunk',
          carrier: bai,
          heavy: true,
          at: [0.15, 0.28, -2.31],
          pick: 451,
          drop: 462,
          rest: [-0.02, 0.28, -2.31],
          start: 450,
        },
      ],
      views: [
        [373, 377.5, father, 'master', 0],
        [377.5, 384, li, 'stairs', 0.52],
        [384, 395, li, 'medium', -0.58],
        [395, 402, father, 'medium'],
        [412, 425, li, 'stairs'],
        [450, 463, bai, 'stairs', 0.58],
      ],
      evidence: [
        [374, '扛箱子从上层栏杆后出现'],
        [378, '转角接箱'],
        [383, '大嘴伏在箱子上'],
        [422, '弯腰提箱'],
        [460, '老白下楼'],
      ],
    },
    7: {
      cast: '李大嘴 白展堂',
      actions: [
        [li, 'lean', 475, 489, 0.35],
        [bai, 'point', 500, 506],
        [li, 'reach', 522, 528],
      ],
      evidence: [[502.52, '老白在磨边比划']],
    },
    8: {
      cast: '佟湘玉 邢育森 杨蕙兰 莫小贝 蕙兰父',
      paths: {
        邢育森: [
          [8.72, 0.57, -1.57],
          [535, 541, [0.88, 1.68, -0.58]],
          [604, 607, [8.9, 0.44, 1.56]],
        ],
      },
      actions: [
        [xing, 'lean', 541, 603, 0.17],
        [xing, 'flinch', 601, 604],
      ],
      views: [
        [535, 542, xing, 'master'],
        [602, 607, xing, 'two'],
      ],
      evidence: [[587.8, '疲惫的老邢坐在桌边']],
    },
    9: {
      cast: '李大嘴 白展堂 杨蕙兰 蕙兰父 食客',
      paths: {
        杨蕙兰: [
          [8.81, 0.08, -1.5],
          [654, 660, [3.43, -0.09, -1.19]],
        ],
        蕙兰父: [
          [8.83, 1.36, -1.48],
          [654, 660, [3.55, 1.34, -1.04]],
        ],
      },
      actions: [
        [li, 'reach', 685, 697],
        [yang, 'lean', 688, 693, 0.19],
      ],
      views: [[653, 662, yang, 'two']],
      evidence: [[654.5, '蕙兰父女回来']],
    },
    10: {
      cast: '杨蕙兰 蕙兰父 白展堂 李大嘴 莫小贝 郭芙蓉',
      paths: {
        杨蕙兰: ['landing', [733, 740, 'foot'], [740, 743, [1.56, -1, -0.32]]],
        蕙兰父: ['corner', [733, 735, 'landing'], [735, 742, 'foot'], [742, 745, [0.18, -1, 0.12]]],
        白展堂: [
          [3.42, 0.28, -1.31],
          [737, 740, [1.74, -2.23, -1.51]],
          [744, 746, 'foot'],
          [746, 749, [2.3, -2.07, -0.85]],
          [769, 772, 'foot'],
          [772, 780, 'landing'],
          [780, 782.5, [-1.58, -5.49, 1.57, 3.36]],
        ],
        李大嘴: [[-0.61, 1.63, 0.61]],
        莫小贝: [
          [-0.8, -5.47, 0.16],
          [791, 794, [-1.3, -0.92, 0.47]],
        ],
        郭芙蓉: [
          [0.35, -5.62, 0.09],
          [792, 795, [0.56, -3.42, 0.4]],
        ],
      },
      actions: [
        [bai, 'crouch', 783, 789],
        [bai, 'reach', 784, 790],
        [guo, 'reach', 791, 797],
        [bei, 'flinch', 794, 797],
      ],
      items: [
        {
          kind: 'trunk',
          carrier: father,
          heavy: true,
          at: [-0.47, 4.35, -4.9],
          pick: 733,
          drop: 742,
          rest: [-0.44, 0.28, -2.28],
          end: 744,
        },
        {
          kind: 'trunk',
          carrier: bai,
          heavy: true,
          at: [-0.44, 0.28, -2.28],
          start: 744,
          pick: 746.05,
          drop: 749,
          rest: [2.01, 0.28, -2.14],
          end: 768,
        },
        {
          kind: 'trunk',
          carrier: bai,
          heavy: true,
          at: [2.01, 0.28, -2.14],
          start: 768,
          pick: 769,
          drop: 783,
          rest: [-0.94, 3.64, -5.49],
        },
      ],
      views: [
        [733, 737, yang, 'master', 0.54],
        [737, 742, father, 'stairs', 0.76],
        [744, 746, bai, 'stairs'],
        [746, 749, bai, 'two', 1.43],
        [768, 773, bai, 'two', 0.3],
        [773, 776, bai, 'stairs', -1.04],
        [776, 779, bai, 'stairs', 1.36],
        [779, 780.5, bai, 'stairs', 0.12],
        [780.5, 783, bai, 'stairs', 0.86],
        [783, 789, bai, 'insert', 0.39],
        [791, 795, guo, 'two'],
      ],
      evidence: [
        [734.9, '蕙兰先下，父亲提箱随后'],
        [740, '老白迎上'],
        [770, '双手提绳'],
        [785, '栏杆后解开绳结'],
        [792, '小贝小郭拉扯进门'],
      ],
    },
    12: {
      cast: '蕙兰父 杨蕙兰 郭芙蓉',
      outfit: { 郭芙蓉: 'greenMan' },
      actions: [[guo, 'point', 842, 845]],
      items: [{ kind: 'sword', carrier: father }],
      evidence: [
        [837.82, '父女并肩从正门出来'],
        [842.44, '小郭变装'],
      ],
    },
    13: {
      cast: '郭芙蓉 杨蕙兰',
      outfit: { 郭芙蓉: 'greenMan' },
      items: [{ kind: 'fan', carrier: guo }],
      views: [
        [846, 857, guo, 'two', 0],
        [857, 864, yang, 'two', 0],
        [864, 870, guo, 'medium', 0],
      ],
      evidence: [
        [863.3, '第二段双人舞'],
        [869, '小郭展开折扇'],
      ],
    },
    14: {
      cast: '郭芙蓉 蕙兰父 杨蕙兰 吕秀才 食客 白展堂',
      outfit: { 郭芙蓉: 'greenMan' },
      actions: [
        [guo, 'point', 888, 894],
        [yang, 'reach', 913, 919],
        [yang, 'flinch', 918, 922],
      ],
      items: [
        { kind: 'sword', carrier: yang, start: 913, end: 918 },
        { kind: 'broken', carrier: yang, start: 918 },
      ],
      evidence: [[899, '男装小郭在门口应战']],
    },
    15: {
      cast: '李大嘴 佟湘玉 白展堂 吕秀才 杨蕙兰 郭芙蓉',
      actions: [
        [li, 'lean', 928, 950, 0.41],
        [tong, 'reach', 928, 941],
        [guo, 'point', 1005, 1012],
        [yang, 'flinch', 1070, 1074],
      ],
      evidence: [[928.46, '众人劝大嘴']],
    },
    16: {
      cast: '李大嘴 郭芙蓉 邢育森',
      actions: [
        [xing, 'reach', 1148, 1157],
        [guo, 'crouch', 1201, 1210],
      ],
      items: [{ kind: 'bowl', carrier: xing, start: 1146, end: 1158 }],
      evidence: [[1154.4, '老邢端碗喝汤']],
    },
    17: {
      cast: '吕秀才 郭芙蓉',
      outfit: { 郭芙蓉: 'jade' },
      actions: [
        [lu, 'reach', 1212, 1221],
        [guo, 'reach', 1213, 1228],
        [guo, 'flinch', 1227, 1230],
      ],
      items: [
        { kind: 'desk', at: [0, 0, 0.46], end: 1220 },
        { kind: 'drawing', at: [0, 1.04, 0.52], start: 1220, end: 1229 },
      ],
      views: [
        [1211.5, 1220, guo, 'master', 0],
        [1220, 1229, lu, 'master', 0],
        [1229, 1236.5, guo, 'two'],
      ],
      evidence: [
        [1213, '秀才带着小郭作画'],
        [1223, '两人展示画作'],
      ],
    },
    18: {
      cast: '李大嘴 郭芙蓉 佟湘玉 吕秀才 白展堂 莫小贝',
      paths: { 李大嘴: ['turn', [1338, 1341, 'foot']] },
      actions: [
        [li, 'sit', 1236, 1336],
        [li, 'reach', 1343, 1369],
        [tong, 'point', 1370, 1375],
      ],
      items: [
        { kind: 'bowl', carrier: li, start: 1343, end: 1363 },
        {
          kind: 'cup',
          carrier: li,
          start: 1364,
          end: 1372,
          flight: [1368, 1369, [0.71, 0.1, -1.68], 0.38],
          spin: 4.8,
        },
      ],
      views: [
        [1236.5, 1241, li, 'medium'],
        [1366, 1371, li, 'master'],
      ],
      evidence: [[1237, '大嘴坐在楼梯上']],
    },
    19: {
      cast: '李大嘴 佟湘玉 白展堂 邢育森 郭芙蓉',
      actions: [
        [li, 'reach', 1395, 1408],
        [tong, 'reach', 1495, 1503],
        [bai, 'flinch', 1553, 1557],
      ],
      items: [{ kind: 'bowl', carrier: li, end: 1416 }],
      evidence: [[1396.5, '大嘴一边收拾一边吃']],
    },
    20: {
      cast: '郭芙蓉 佟湘玉 白展堂 李大嘴 打折 美丽',
      actions: [
        [guo, 'reach', 1560, 1571],
        [tong, 'reach', 1561, 1569],
        [li, 'flinch', 1662, 1666],
        [bai, 'point', 1685, 1689],
      ],
      items: [{ kind: 'darts', at: [-0.48, 1.1, -9.21], start: 1673 }],
      evidence: [[1667.12, '厨房里循声张望']],
    },
    21: {
      cast: '白展堂 李大嘴 邢育森 吕秀才 佟湘玉 郭芙蓉 怪声',
      paths: { 怪声: [[-3.27, -5.46, 0.12, 3.36]] },
      actions: [
        [bai, 'point', 1886, 1889],
        [li, 'recoil', 1873, 1875],
      ],
      evidence: [[1888.8, '老白抬手带人冲向厨房']],
    },
    22: {
      cast: '白展堂 李大嘴 佟湘玉 怪声 金长老 银长老',
      paths: {
        怪声: [[0.12, -9.56, -1.42]],
        金长老: [[-4.55, -8.26, 0.18]],
        银长老: [[-3.06, -8.02, -0.32]],
      },
      actions: [
        [bai, 'reach', 1895, 1928],
        [li, 'reach', 1896, 1958],
        [tong, 'flinch', 1930, 1934],
      ],
      items: [
        { kind: 'torch', carrier: bai, end: 1937 },
        { kind: 'smoke', at: [-3.16, 0.94, -9.35], start: 1916 },
      ],
      evidence: [
        [1895.58, '点燃柴火'],
        [1989, '灶间烟雾'],
      ],
    },
    23: {
      cast: '邢育森 白展堂 李大嘴 吕秀才 佟湘玉 郭芙蓉',
      paths: {
        邢育森: ['landing', [1997, 2003, 'foot'], [2003, 2006, [0.87, -2, -0.3]]],
        白展堂: [
          [-2.21, -2.31, 0.94, 0.96],
          [1997, 1999, [-1.33, -0.92, 0.43]],
        ],
        李大嘴: [[0.55, 1.7, -0.25]],
        吕秀才: [[-0.4, 1.51, 0.44]],
        佟湘玉: [[2.38, 1.5, -0.58]],
        郭芙蓉: [[-1.86, 1.56, 0.76]],
      },
      actions: [[xing, 'point', 2011, 2017]],
      views: [[1996, 2004, xing, 'stairs', 0.57]],
      evidence: [
        [1997.7, '老邢从二楼下来'],
        [1999, '转角处让路'],
      ],
    },
    24: {
      cast: '上官云顿 白展堂 郭芙蓉 佟湘玉 吕秀才 李大嘴',
      paths: {
        上官云顿: [
          [8.82, 0.65, -1.52],
          [2158, 2164, [2.87, 1.3, -1.15]],
        ],
        吕秀才: [[-1.06, 1.6, 0.8]],
        李大嘴: [
          [-2.18, 1.7, 0.8],
          [2301, 2303, [-2.31, 0.2, 2.98]],
          [2303, 2305, [-2.41, -0.9, 2.99]],
          [2305, 2307, 'foot'],
          [2307, 2313, 'landing'],
          [2313, 2316, [-1.14, -5.42, 0.05, 3.36]],
        ],
      },
      actions: [
        [bai, 'reach', 2162, 2170],
        [villain, 'reach', 2183, 2192],
        [guo, 'point', 2313, 2316],
        [guo, 'recoil', 2316, 2318],
        [bai, 'recoil', 2325, 2327],
        [tong, 'flinch', 2341, 2344],
        [li, 'point', 2374, 2377],
        [villain, 'recoil', 2378, 2382],
      ],
      items: [
        { kind: 'scroll', carrier: villain, start: 2184, end: 2203 },
        {
          kind: 'darts',
          at: [-1.14, 4.61, -5.1],
          start: 2375.6,
          end: 2379,
          flight: [2375.9, 2377, [2.76, 1.33, 1.27], 0.32],
          spin: 7,
        },
      ],
      views: [
        [2158, 2165, villain, 'two'],
        [2307, 2312, li, 'stairs'],
        [2312, 2318, guo, 'two'],
        [2371, 2377, li, 'stairs', 0],
        [2377, 2383, villain, 'medium'],
      ],
      evidence: [
        [2258.5, '上官云顿围住众人'],
        [2371.3, '大嘴在二楼喊话'],
        [2376.2, '暗器出手'],
      ],
    },
    25: {
      cast: '邢育森 佟湘玉 郭芙蓉 李大嘴 白展堂 吕秀才 莫小贝',
      paths: { 莫小贝: [[-0.48, 0, 0.35, 6.5]] },
      actions: [
        [guo, 'crouch', 2444, 2452],
        [bei, 'lean', 2505, 2511, 0.36],
      ],
      sets: [[2505, '屋顶']],
      views: [[2505, 2511, bei, 'medium']],
      evidence: [[2508.92, '小贝从屋顶探头']],
    },
  },
}
