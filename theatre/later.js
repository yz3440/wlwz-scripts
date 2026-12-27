// Recorder seconds. Each row starts with a frame reference, the subject and
// the action in the reference. Extra cuts, marks and clips are interpolated.
// A mark belongs to an actor for the entire scene, including reaction shots.
const tong = '佟湘玉',
  guo = '郭芙蓉',
  bai = '白展堂',
  lu = '吕秀才',
  li = '李大嘴',
  bei = '莫小贝',
  xing = '邢育森',
  yan = '燕小六',
  mi = '小米',
  ji = '姬无命',
  dou = '窦先生',
  thief = '黑衣人'
const staff = [bai, tong, guo, li, lu, bei]
const on = (name, motion, a, b, value = 1, fade = 0.32) => [name, motion, a, b, value, fade]
const hold = (kind, name, start, end, hand = 0) => ({ kind, carrier: name, start, end, socket: [name, hand] })
const prop = (kind, at, start = 0, end = Infinity) => ({ kind, at, start, end })
const toss = (kind, at, to, start, end, height = 1) => ({
  ...prop(kind, at, start, end + 0.18),
  flight: [start, end, to, height],
  spin: 6.28,
})
const action = (name, motion, a, b, kind, hand) => ({
  actions: [on(name, motion, a, b)],
  items: kind ? [hold(kind, name, a, b, hand)] : [],
})
const hallFood = () => [
  prop('bowl', [0.17, 0.88, 0.33]),
  prop('bowl', [1.27, 0.88, 0.3]),
  prop('cup', [0.78, 0.88, 0.67]),
]
const yardDoor = [11.24, -10.57, 1.57]
const bedrooms = [
  [-4.31, -15.24, 0.84],
  [-2.03, -15.19, -0.86],
]
const upstairs = 3.36
const up = (x, z, face) => [x, z, face, upstairs]
const hug = (a, b, start, end) => [on(a, 'embrace', start, end), on(b, 'embrace', start + 0.15, end)]
const fight = (a, b, t) => [on(a, 'kick', t - 0.6, t + 0.5), on(b, 'recoil', t, t + 1.1, 0.86)]
const shots = {
  7: [
    [
      9.75,
      tong,
      '对镜梳妆',
      {
        ...action(tong, 'groom', 9.2, 89, 'mirror'),
        paths: { [guo]: [up(-1.75, -6.83, -1.25)], [tong]: [up(-3.35, -7.49, 0.06)] },
        views: [
          [9.6, 14, tong, 'medium', -0.04],
          [47, 51, guo, 'two'],
        ],
      },
    ],
    [
      145.04,
      li,
      '灯下听秀才念叨',
      {
        actions: [on(lu, 'lookDown', 96, 132), on(li, 'sleepy', 94, 131), on(li, 'shake', 141, 145)],
        items: [prop('lamp', [-3.15, 0.86, -15.42]), hold('book', lu, 97, 135)],
      },
    ],
    [
      201.07,
      tong,
      '持镜下楼，小郭扫地',
      {
        paths: {
          [tong]: ['landing', [195, 201, 'foot'], [201, 203, [0.35, -1.23, -0.18]]],
          [lu]: [[-1.48, -1, 0.8]],
        },
        actions: [on(tong, 'groom', 194, 244), on(guo, 'sweep', 196, 289)],
        items: [hold('mirror', tong, 195, 245), hold('broom', guo, 196, 289)],
        views: [
          [195, 201, tong, 'stairs'],
          [201, 205, tong, 'medium'],
          [205, 210, guo, 'master'],
        ],
      },
    ],
    [
      385.2,
      tong,
      '绕嫁妆箱后开盖',
      {
        paths: {
          [tong]: [
            up(-4.25, -7.66, 0.9),
            [375, 377, up(-3.94, -6.79, 2.1)],
            [381, 384, up(-2.71, -6.81, -2.25)],
          ],
        },
        actions: [on(tong, 'crouch', 390, 397), on(tong, 'reach', 391, 398), on(tong, 'recoil', 397, 403)],
        items: [prop('trunk', [-3.46, 3.65, -7.73]), prop('smoke', [-3.4, 3.55, -7.74], 397, 403)],
        views: [[383, 399, tong, 'two', 0.18]],
      },
    ],
    [
      513.67,
      guo,
      '院中巨响，二人躲闪',
      {
        actions: [on(lu, 'flinch', 512, 515), on(guo, 'crouch', 512.8, 516)],
        views: [[512, 517, lu, 'group']],
      },
    ],
    [
      582.28,
      tong,
      '两人冲进房里，掌柜坐着',
      {
        paths: {
          [guo]: ['landing', [519, 521, up(-3.3, -6.89, 0.2)], [521, 523, up(-4.12, -7.77, 0.81)]],
          [bai]: [
            'corner',
            [520, 522, 'landing'],
            [522, 524, up(-3.24, -6.87, -2.7)],
            [524, 525, up(-2.84, -7.29, -0.81)],
          ],
        },
        actions: [on(tong, 'sit', 517, 641), on(tong, 'recoil', 518, 541, 0.48)],
        items: [prop('smoke', [-1.74, 3.41, -7.31], 518, 535)],
        views: [
          [518, 523, guo, 'two'],
          [523, 525, bai, 'medium'],
        ],
      },
    ],
    [
      726.68,
      lu,
      '向女寝喊话，递簪子',
      {
        paths: {
          [lu]: [
            [8, -9.1, 1.3],
            [653, 657, yardDoor],
            [661, 663, [10.2, -10.54, 1.57]],
          ],
          [guo]: [
            [13.5, -10.55, -1.57],
            [664, 667, [11.68, -10.55, -1.57]],
          ],
        },
        door: [663, 1.1],
        actions: [
          on(lu, 'knock', 658.4, 658.77),
          on(lu, 'point', 725, 729),
          on(guo, 'reach', 746, 749),
          on(lu, 'offer', 759, 791),
          on(guo, 'offer', 789, 797),
        ],
        items: [hold('satchel', guo, 748, 755), hold('pin', lu, 760, 790), hold('pin', guo, 790, 801)],
        views: [
          [656, 661, lu, 'two'],
          [663, 668, guo, 'medium', 0.55],
          [788, 792, lu, 'insert'],
        ],
      },
    ],
    [
      855.7,
      lu,
      '吹灯，大嘴装睡',
      {
        actions: [on(li, 'sleepy', 814, 859), on(lu, 'lean', 850, 859, 0.32), on(lu, 'lookDown', 848, 861)],
        items: [prop('lamp', [-3.27, 0.84, -15.2], 815, 857)],
      },
    ],
    [
      973.03,
      lu,
      '酒坛旁对视',
      {
        items: [prop('vat', [0.42, 0.86, 0.26])],
        actions: [on(lu, 'offer', 962, 975), on(guo, 'recoil', 968, 973)],
      },
    ],
    [
      982.63,
      guo,
      '后院挥扫帚',
      {
        ...action(guo, 'sweep', 978, 1037, 'broom'),
        views: [
          [979, 986, guo, 'master', 0],
          [1022, 1026, tong, 'two'],
        ],
      },
    ],
    [
      1101.52,
      tong,
      '掌柜上前劝架',
      {
        actions: [
          on(lu, 'recoil', 1073, 1078),
          on(tong, 'point', 1098, 1105),
          on(guo, 'lean', 1099, 1104, 0.28),
        ],
      },
    ],
    [
      1193.26,
      tong,
      '桌边把簪子交给小郭',
      {
        actions: [
          on(lu, 'sit', 1137, 1257),
          on(tong, 'offer', 1188, 1195),
          on(guo, 'offer', 1192, 1201),
          on(guo, 'crouch', 1247, 1252),
        ],
        items: [hold('pin', tong, 1188, 1194), hold('pin', guo, 1194, 1201)],
        views: [
          [1189, 1196, tong, 'insert'],
          [1247, 1253, guo, 'medium'],
        ],
      },
    ],
    [
      1269.82,
      bei,
      '谈情记，两人背靠背，小贝钻到中间',
      {
        ensemble: [guo, lu, bei],
        paths: {
          [bei]: [
            [0, -2.46, 0],
            [1266, 1269, [0, -0.88, 0]],
            [1275, 1277, [0, -1.84, 0]],
          ],
        },
        actions: [
          on(guo, 'dance', 1258, 1268),
          on(lu, 'dance', 1258, 1268),
          on(bei, 'crouch', 1267, 1274),
          on(bei, 'dance', 1275, 1286),
        ],
        views: [
          [1257, 1267, guo, 'group'],
          [1267, 1276, bei, 'master'],
          [1276, 1281, lu, 'two'],
        ],
      },
    ],
    [
      1291.64,
      guo,
      '木桶边洗衣',
      {
        paths: { [guo]: [[4.95, -9.23, -0.59]], [tong]: [[3.36, -9.13, 1.13]] },
        ...action(guo, 'scrub', 1289, 1365, 'towel'),
        views: [
          [1290, 1298, guo, 'master'],
          [1356, 1363, bei, 'two'],
        ],
      },
    ],
    [
      1438.92,
      li,
      '给秀才上药',
      {
        actions: [on(li, 'offer', 1434, 1445), on(lu, 'flinch', 1437, 1440)],
        items: [hold('bowl', li, 1434, 1445)],
      },
    ],
    [
      1446.07,
      guo,
      '仰卧起坐，切回男寝对答',
      {
        paths: { [lu]: [bedrooms[0]], [li]: [bedrooms[1]] },
        actions: [on(guo, 'exercise', 1445, 1483), on(lu, 'lean', 1485, 1503, 0.24)],
        views: [
          [1445.57, 1450, guo, 'master'],
          [1486, 1491, lu, 'medium'],
          [1525, 1529, li, 'medium'],
        ],
      },
    ],
    [
      1631.84,
      guo,
      '擂台对峙',
      {
        actions: [
          on(bai, 'offer', 1531, 1541),
          on(lu, 'point', 1615, 1621),
          on(guo, 'point', 1629, 1634),
          ...fight(guo, lu, 1731),
        ],
        items: [hold('board', bai, 1531, 1542)],
        views: [
          [1629, 1634, guo, 'close'],
          [1729, 1734, lu, 'group'],
        ],
      },
    ],
    [
      1824.02,
      guo,
      '掀桌，饭菜飞起',
      {
        actions: [on(guo, 'sweep', 1737, 1742), on(lu, 'flinch', 1738, 1742), on(lu, 'smile', 1820, 1828)],
        items: [
          ...hallFood(),
          ...[-1, 0, 1].map((x, i) =>
            toss('bowl', [x + 0.55, 0.9, 0.28], [x * 2, 0.1, 1.2], 1738 + i * 0.14, 1739 + i * 0.14, 1.45),
          ),
        ],
        views: [[1736.73, 1742, guo, 'group']],
      },
    ],
    [
      1990,
      guo,
      '隔桌掷抹布',
      {
        actions: [on(lu, 'offer', 1986, 1991), on(guo, 'recoil', 1989, 1992)],
        items: [
          toss('towel', [-0.43, 1.22, 1.73], [1, 0.85, 0.57], 1987, 1988),
          toss('towel', [-0.43, 1.22, 1.73], [1.1, 1, 1.83], 1989, 1990),
        ],
      },
    ],
    [
      2018.91,
      lu,
      '上药时小郭进门',
      {
        ensemble: [lu, guo, li],
        paths: {
          [guo]: [
            [-4.94, -13.37, 1.5],
            [2019, 2022, [-1.66, -13.62, -1.33]],
          ],
          [li]: [[-2.02, -15.34, -1.06]],
        },
        actions: [on(li, 'offer', 2013, 2022), on(lu, 'flinch', 2017, 2021)],
        views: [
          [2014, 2019, li, 'two'],
          [2019, 2023, guo, 'master'],
        ],
      },
    ],
    [
      2086.23,
      lu,
      '扎草人，小郭俯身看',
      {
        ...action(lu, 'scrub', 2082, 2127, 'doll'),
        views: [
          [2083, 2090, lu, 'insert'],
          [2125, 2130, guo, 'two'],
        ],
      },
    ],
    [
      2223.58,
      lu,
      '男寝内议论，门口偷听',
      {
        actions: [
          on(guo, 'listenDoor', 2171, 2278),
          on(bei, 'listenDoor', 2171, 2278),
          on(lu, 'recoil', 2221, 2226),
        ],
        views: [
          [2259, 2267, guo, 'two'],
          [2267, 2273, bei, 'medium'],
        ],
      },
    ],
    [
      2413.68,
      guo,
      '双手端锅，蒜味熏倒众人',
      {
        actions: [
          on(guo, 'liftPot', 2409, 2421),
          on(lu, 'lean', 2413, 2419, 0.3),
          ...[tong, bei, xing, bai].map((n, i) => on(n, 'stagger', 2415 + i * 0.28, 2423)),
        ],
        items: [hold('pot', guo, 2409, 2421, 'both')],
        views: [
          [2410, 2417, guo, 'medium'],
          [2417, 2423, tong, 'group'],
        ],
      },
    ],
  ],
  8: [
    [
      30.42,
      guo,
      '众人忙碌，擦桌子',
      { ...action(guo, 'scrub', 5, 49, 'towel'), views: [[23, 32, guo, 'group']] },
    ],
    [
      74.07,
      tong,
      '红盖头，差役从街头走近',
      {
        paths: {
          [li]: [
            [10.63, -3.86, 0.08],
            [102, 108, [10.63, 0.77, -1.53]],
          ],
          [xing]: [
            [11.75, -4.56, 0.12],
            [103, 108, [11.75, 0.32, -1.64]],
          ],
        },
        actions: [on(tong, 'veil', 66, 307), on(tong, 'reach', 190, 195)],
        items: [prop('trunk', [10.6, 0.29, 2.9])],
        views: [
          [67, 76, tong, 'two', 0.06],
          [102, 108, li, 'master'],
        ],
      },
    ],
    [
      309.39,
      tong,
      '新娘进门，老白搬箱',
      {
        paths: {
          [tong]: [
            [6.6, 0.64, -1.57],
            [309, 313, [3.6, 0.64, -1.57]],
          ],
        },
        actions: [on(tong, 'veil', 308, 372), on(bai, 'point', 360, 365)],
        items: [{ kind: 'trunk', carrier: bai, pick: 313, drop: 374, heavy: true, at: [1, 0.28, 1.3] }],
      },
    ],
    [
      377.95,
      bai,
      '箱子落地，白展堂喘气',
      {
        actions: [on(bai, 'lean', 374, 384, 0.37), on(tong, 'veil', 374, 393), on(tong, 'reach', 391, 394)],
        items: [{ kind: 'trunk', carrier: bai, pick: 374, drop: 377, heavy: true, at: [-5.38, 3.64, -12.9] }],
        views: [
          [375, 379, bai, 'master'],
          [390, 395, tong, 'medium'],
        ],
      },
    ],
    [
      689.36,
      tong,
      '狼吞虎咽，举盘遮掩',
      {
        actions: [on(tong, 'eat', 638, 674), on(tong, 'liftPot', 674, 681), on(bei, 'flinch', 672, 675)],
        items: [...hallFood(), hold('bowl', tong, 638, 682, 'both')],
      },
    ],
    [
      932.87,
      bai,
      '门外敲门，小贝躲避，二人相拥',
      {
        paths: {
          [bai]: [
            'threshold',
            [754, 756, 'inside'],
            [756, 758, up(-2.16, -12.62, -1.4)],
            [928, 931, up(-3.57, -12.45, -1.46)],
          ],
          [tong]: [up(-4.54, -12.4, 1.49)],
          [bei]: [up(-5.68, -13, 0.84)],
        },
        guestDoor: [0, [753.5, 754.1, 1]],
        actions: [on(bai, 'knock', 752.2, 752.6), on(bei, 'crouch', 753, 760), ...hug(tong, bai, 930.4, 936)],
        views: [
          [747, 754, bai, 'medium'],
          [754, 757, bei, 'two'],
          [928, 935, bai, 'two', -0.25],
        ],
      },
    ],
    [
      952.16,
      tong,
      '屋顶暗号，老白离开',
      {
        actions: [on(tong, 'lean', 938, 962, 0.27), on(bai, 'flinch', 952, 954)],
        paths: { [bai]: [up(-4.54, -12.4, 1.49), [960, 963, 'inside'], [963, 965, 'threshold']] },
        guestDoor: [0, [961, 962, 1]],
        views: [[960, 966, bai, 'master']],
      },
    ],
    [
      1019.72,
      ji,
      '巷中拦住老白',
      {
        paths: {
          [bai]: [
            [9.1, 4.82, 3.1],
            [973, 979, [9.1, 1.43, 2.98]],
          ],
        },
        actions: [on(ji, 'point', 1017, 1022)],
      },
    ],
    [
      1113.14,
      ji,
      '蒙脸，转向店门',
      {
        paths: {
          [ji]: [
            [4.33, 0.42, -1.4],
            [1148, 1154, [6.54, 0.69, 1.53]],
          ],
        },
        actions: [on(ji, 'mask', 1063, 1159), on(lu, 'recoil', 1067, 1072)],
        views: [[1148, 1157, ji, 'master']],
      },
    ],
    [
      1166.31,
      ji,
      '井口拦人，秀才被架住',
      {
        ensemble: [ji, bai, guo, lu],
        paths: {
          [ji]: [
            [4.38, -9.67, -1.15],
            [1166, 1168, [4.13, -9.75, -1.18]],
          ],
          [lu]: [
            [3.36, -9.49, 0],
            [1165, 1167, [2.98, -9.89, 0, 0.62]],
            [1169, 1171, [2.85, -9.39, 0]],
          ],
          [bai]: [
            [6.89, -9.13, -1.3],
            [1167, 1171, [5.33, -9.23, -1.17]],
          ],
        },
        actions: [
          on(ji, 'liftPot', 1162, 1170),
          on(lu, 'recline', 1163, 1171, 0.71, 0.88),
          on(bai, 'point', 1169, 1174),
        ],
        views: [
          [1162, 1165, lu, 'two'],
          [1165, 1170, ji, 'master', -0.4],
          [1170, 1174, bai, 'two'],
        ],
      },
    ],
    [
      1304.4,
      li,
      '救人记，围着椅子救人',
      {
        ensemble: [tong, bei, li, yan, xing, guo],
        actions: [
          on(tong, 'sit', 1268, 1314),
          on(bei, 'recoil', 1272, 1285),
          on(yan, 'sweep', 1280, 1307),
          on(li, 'liftPot', 1290, 1310),
          ...hug(tong, bei, 1311, 1320),
        ],
        items: [hold('lantern', yan, 1273, 1308)],
        views: [
          [1269, 1280, tong, 'group'],
          [1280, 1290, yan, 'master'],
          [1290, 1296, xing, 'two'],
          [1296, 1302, guo, 'two'],
          [1302, 1310, li, 'group'],
          [1311, 1322, bei, 'two'],
        ],
      },
    ],
    [
      1487.14,
      bei,
      '桌上摆菜，小贝倒酒',
      {
        actions: [
          on(ji, 'offer', 1416, 1421),
          on(bei, 'pour', 1434, 1438),
          on(li, 'eat', 1511, 1629),
          on(xing, 'eat', 1514, 1629),
        ],
        items: [...hallFood(), hold('cup', bei, 1427, 1441)],
        views: [[1433, 1439, bei, 'insert']],
      },
    ],
    [
      1713.46,
      ji,
      '两人倒下，姬无命拿出玉佩',
      {
        ensemble: [bai, ji, li, xing],
        actions: [
          on(li, 'recline', 1635, 1794, 0.95, 1),
          on(xing, 'recline', 1636, 1794, 0.94, 1),
          on(ji, 'offer', 1709, 1724),
        ],
        items: [hold('ring', ji, 1709, 1724)],
        views: [
          [1634.29, 1637, li, 'group'],
          [1637, 1640, xing, 'medium'],
          [1711, 1716, ji, 'insert'],
        ],
      },
    ],
    [
      1794.98,
      bai,
      '俯身拖人，切至后院',
      {
        ensemble: [bai, xing],
        sets: [[1793.3, '大堂']],
        paths: {
          [bai]: [
            [4.08, 1, 1.57],
            [1795, 1796.8, [2.79, 1, 1.57]],
          ],
          [xing]: [
            [5.1, 1, 0],
            [1795, 1796.8, [3.81, 1, 0]],
          ],
        },
        actions: [
          on(bai, 'crouch', 1793.5, 1795.5),
          on(bai, 'reach', 1794, 1797),
          on(xing, 'recline', 1792, 1798, 0.95),
        ],
        views: [
          [1793.3, 1795, bai, 'master'],
          [1795, 1796.8, xing, 'master'],
        ],
      },
    ],
    [
      1825.26,
      tong,
      '指向厨房，夺刀',
      {
        ensemble: [bai, tong, bei, ji],
        actions: [on(bai, 'point', 1797, 1805), on(tong, 'offer', 1823, 1831), on(ji, 'recoil', 1824, 1827)],
        items: [hold('sword', ji, 1797, 1824), hold('sword', tong, 1824, 1832)],
        views: [
          [1821, 1824, ji, 'two'],
          [1824, 1828, tong, 'medium'],
        ],
      },
    ],
    [
      1865.34,
      li,
      '爆响惊醒厨房里的捕头',
      {
        actions: [
          on(li, 'crouch', 1853, 1864),
          on(xing, 'recline', 1853, 1876, 0.82),
          on(li, 'flinch', 1854, 1860),
        ],
        items: [prop('smoke', [-4, 0.2, -10.2], 1854, 1865)],
      },
    ],
    [
      1887.72,
      ji,
      '烟散后现出姬无命',
      {
        ensemble: [bai, ji],
        actions: [on(ji, 'stagger', 1878, 1894)],
        items: [prop('smoke', [6, 0, -9]), prop('smoke', [6.98, 0.19, -9.21], 1878, 1889)],
        views: [
          [1878, 1885, bai, 'master'],
          [1885, 1893, ji, 'two'],
        ],
      },
    ],
    [
      1933.42,
      ji,
      '烟里从背后扶住老邢',
      {
        actions: [
          on(xing, 'crouch', 1895, 1902),
          on(ji, 'embrace', 1924, 1937),
          on(bai, 'lean', 1967, 1973, 0.38),
        ],
        items: [prop('smoke', [-3.2, 0, -9.3], 1893, 1951)],
      },
    ],
    [
      2064.9,
      tong,
      '老邢提人，湘玉耳语',
      {
        actions: [on(tong, 'listenDoor', 2061, 2068), on(bei, 'lean', 2062, 2068, 0.21)],
        items: [hold('cuffs', xing, 1980, 2024)],
      },
    ],
    [
      2166.63,
      bai,
      '屋顶吹笛，湘玉坐下',
      {
        actions: [on(bai, 'sit', 2154, 2207), on(bai, 'playPipe', 2154, 2169), on(tong, 'sit', 2164, 2207)],
        items: [hold('flute', bai, 2154, 2169, 'both')],
        views: [[2155, 2165, bai, 'medium']],
      },
    ],
    [
      2214.27,
      bei,
      '发糕上桌，小贝跑向门口',
      {
        paths: {
          [bei]: [
            [3.05, 1.23, 1.53],
            [2233, 2236, [6.47, 0.6, 1.57]],
            [2240, 2243, [3.05, 1.23, -1.3]],
          ],
        },
        items: [prop('buns', [0.56, 0.89, 0.2])],
        views: [[2233, 2238, bei, 'master']],
      },
    ],
    [
      2441.8,
      tong,
      '围桌吃饭，回到今日的客栈',
      { actions: staff.map((n, i) => on(n, 'eat', 2374 + i, 2401 + i)), items: hallFood() },
    ],
  ],
  9: [
    [
      95.36,
      xing,
      '众食客争执，小贝溜进店',
      {
        paths: {
          [bei]: [
            [6.41, 0.68, -1.57],
            [151, 155, [5.46, 1.63, -1.25]],
          ],
        },
        actions: [on(xing, 'point', 93, 98), on(bei, 'crouch', 150, 157, 0.64)],
        views: [[151, 156, bei, 'master']],
      },
    ],
    [
      268.1,
      bei,
      '夜里围桌摆棋',
      {
        items: [prop('game', [0.55, 0.91, 0.26])],
        actions: [on(tong, 'reach', 219, 223), on(bei, 'lookDown', 258, 275), on(lu, 'point', 262, 273)],
      },
    ],
    [
      378.46,
      xing,
      '喝彩鼓掌',
      { actions: [guo, tong, xing, bai, '王公子'].map((n) => on(n, 'applaud', 371, 380)) },
    ],
    [
      488.24,
      lu,
      '佯装打小贝，转手打自己',
      {
        actions: [
          on(lu, 'point', 488, 492),
          on(bei, 'flinch', 491, 495),
          on(lu, 'selfSlap', 494, 496),
          on(lu, 'recoil', 495, 496),
        ],
        views: [[492, 497, lu, 'medium']],
      },
    ],
    [
      625.38,
      '曹先生',
      '大堂争论',
      { actions: [on('曹先生', 'point', 624, 629), on(xing, 'offer', 625, 630)], items: hallFood() },
    ],
    [
      773.12,
      bei,
      '争着教小贝，几人抢话',
      {
        actions: staff.map((n, i) => on(n, 'point', 709 + i * 1.2, 713 + i * 1.2)),
        items: [hold('book', lu, 705, 786)],
      },
    ],
    [
      842.43,
      dou,
      '窦先生到店',
      {
        paths: {
          [dou]: [
            [6.52, 0.56, -1.57],
            [842, 846, [3.9, 0.62, -1.33]],
          ],
        },
        actions: [on(dou, 'lean', 844, 846, 0.21)],
        views: [[842, 847, dou, 'medium']],
      },
    ],
    [
      1001.92,
      dou,
      '在女寝桌边授课',
      {
        paths: { [dou]: [[13.22, -7.63, 1.54]], [bei]: [[15.63, -7.61, -1.51]] },
        actions: [on(dou, 'sit', 967, 1036), on(dou, 'point', 999, 1005), on(bei, 'lookDown', 995, 1003)],
        items: [prop('book', [14.39, 0.94, -7.54])],
        views: [
          [999, 1003, dou, 'two'],
          [1003, 1007, bei, 'medium'],
        ],
      },
    ],
    [
      1167.71,
      tong,
      '转身冲出房间',
      {
        paths: {
          [tong]: [
            [15.37, -10.66, -1.51],
            [1164, 1167, [11.34, -10.6, -1.57]],
          ],
        },
        door: [1163, 0.86],
        views: [[1163, 1169, tong, 'master', 0.7]],
      },
    ],
    [
      1217.1,
      xing,
      '指向店外，食客退场',
      {
        paths: {
          食客甲: [
            [4.15, 0.69, -1.23],
            [1241, 1245, [7.73, 0.61, 1.57]],
          ],
        },
        actions: [on(xing, 'point', 1215, 1219), on(bei, 'flinch', 1239, 1242)],
        views: [[1240, 1246, '食客甲', 'master']],
      },
    ],
    [
      1274.86,
      guo,
      '杂耍记，抛接、跌倒、谢幕',
      {
        ensemble: [li, guo, tong, bai, lu],
        actions: [
          on(li, 'offer', 1257, 1272),
          on(guo, 'stagger', 1272, 1277),
          on(tong, 'stagger', 1273, 1278),
          on(lu, 'applaud', 1279, 1283),
          on(bai, 'dance', 1279, 1284),
        ],
        items: Array.from({ length: 10 }, (_, i) =>
          toss('apple', [-0.8, 0.97, 0], [0.68, 0.05, 0.16 * i], 1260 + i, 1261.55 + i, 1.52),
        ),
        views: [
          [1257, 1271, li, 'master'],
          [1271, 1275, guo, 'group'],
          [1275, 1278, tong, 'two'],
          [1278, 1281, bai, 'master'],
          [1281, 1285, lu, 'master'],
        ],
      },
    ],
    [
      1328.48,
      tong,
      '擀面杖被拦下',
      {
        actions: [on(tong, 'sweep', 1312, 1316), on(bai, 'reach', 1313, 1317), on(guo, 'offer', 1313, 1318)],
        items: [hold('roller', tong, 1310, 1319)],
        views: [[1312, 1317, tong, 'group']],
      },
    ],
    [1404.46, lu, '围着小贝说情', { actions: [on(lu, 'offer', 1401, 1407), on(tong, 'point', 1414, 1418)] }],
    [
      1498.94,
      tong,
      '夜谈，小贝旁听',
      { actions: [on(bei, 'listenDoor', 1451, 1514), on(tong, 'lean', 1496, 1501, 0.14)] },
    ],
    [
      1567.66,
      bei,
      '街边沉入梦里',
      { actions: [on(bei, 'sleepy', 1566, 1578), on(bei, 'crouch', 1568, 1578, 1, 0.95)] },
    ],
    [
      1673.14,
      '闫妮',
      '梦中剧组，收下工钱',
      {
        paths: { 闫妮: [[-1.3, -0.92, 0.07]], 姚晨: [[0.35, -1.06, -0.16]] },
        actions: [on('沙溢', 'offer', 1646, 1651), on(bei, 'offer', 1745, 1755)],
        items: [
          prop('camera', [-2.08, 0, -0.69]),
          prop('camera', [2.8, 0, -1.12]),
          prop('studio', [-1.3, 0, -2.08]),
          hold('slate', '闫妮', 1661, 1688, 'both'),
          hold('slate', '张青', 1709, 1747),
          hold('note', bei, 1746, 1755),
        ],
        views: [
          [1669, 1675, '闫妮', 'two', 0.13],
          [1746, 1751, bei, 'insert'],
        ],
      },
    ],
    [
      1776.79,
      bei,
      '提行李绊倒',
      {
        paths: { [bei]: ['inside', [1768, 1775, up(-4.91, -11.87, 0.44)]] },
        actions: [on(bei, 'stagger', 1775, 1780), on(bei, 'crouch', 1776, 1779)],
        items: [hold('satchel', bei, 1767, 1777)],
        views: [[1772, 1779, bei, 'master']],
      },
    ],
    [
      1982.56,
      '闫妮',
      '接听电话，灯光闪动',
      {
        actions: [on('闫妮', 'phone', 1968, 2023), on('沙溢', 'flinch', 2059, 2061)],
        items: [hold('phone', '闫妮', 1968, 2023), prop('flash', [-3.2, 5, -7.06], 2059.3, 2059.51)],
      },
    ],
    [
      2064.43,
      bei,
      '后院洗衣',
      {
        paths: { [bei]: [[4.95, -9.23, -0.59]], 姜超: [[6.4, -9.06, -0.88]] },
        ...action(bei, 'scrub', 2063, 2112, 'towel'),
      },
    ],
    [
      2207.18,
      '沙溢',
      '片场推搡，众人开打',
      {
        actions: [
          on(bei, 'stagger', 2137, 2143),
          ...fight('喻恩泰', '沙溢', 2264),
          ...fight('姚晨', '姜超', 2271),
        ],
        items: [prop('camera', [2.8, 0, -1.12])],
        views: [
          [2262, 2267, '喻恩泰', 'group'],
          [2270, 2275, '姜超', 'master'],
        ],
      },
    ],
    [2309.12, bei, '门外喝可乐', { ...action(bei, 'eat', 2294, 2324, 'soda') }],
    [
      2392.38,
      bei,
      '梦醒，众人围住小贝',
      {
        actions: [
          on(bei, 'sleepy', 2340, 2351),
          on(bei, 'crouch', 2340, 2352),
          on(tong, 'reach', 2350, 2356),
        ],
      },
    ],
    [
      2522.39,
      tong,
      '盖衣服时飘出百元钞票',
      {
        actions: [on(tong, 'offer', 2516, 2521), on(bei, 'lookDown', 2520, 2524)],
        items: [
          hold('towel', tong, 2514, 2521),
          toss('note', [17.57, 1.39, -8.9], [17.18, 0.13, -8.77], 2521.65, 2523.44, 0.12),
        ],
        views: [[2518, 2524, tong, 'medium', -0.09]],
      },
    ],
  ],
  10: [
    [
      18.79,
      mi,
      '街头投钱，跟小六打快板',
      {
        paths: {
          路人: [
            [9.11, 1.43, 2.28],
            [20, 23, [11.4, 1.62, -1.48]],
          ],
        },
        actions: [
          on('路人', 'offer', 18, 20),
          on(mi, 'crouch', 17, 36),
          on(yan, 'applaud', 102, 139),
          on(mi, 'applaud', 108, 140),
        ],
        items: [
          prop('bowl', [9.31, 0.13, 0.57]),
          toss('coin', [9.65, 1.08, 1.21], [9.31, 0.21, 0.57], 18.65, 19.5, 0.2),
          hold('clapper', yan, 101, 141),
        ],
        views: [
          [18.64, 21, mi, 'master'],
          [108, 113, yan, 'two'],
        ],
      },
    ],
    [221.22, xing, '训诫小六', { actions: [on(xing, 'point', 220, 224), on(yan, 'lean', 221, 224, 0.23)] }],
    [
      333.4,
      yan,
      '席间谈话',
      { actions: [on(yan, 'eat', 309, 339), on(mi, 'reach', 328, 332)], items: hallFood() },
    ],
    [
      440.51,
      xing,
      '叫一桌酒席',
      {
        actions: [on(xing, 'offer', 414, 419), on(guo, 'recoil', 441, 444)],
        items: [hold('cup', xing, 437, 452)],
      },
    ],
    [
      560.08,
      yan,
      '气氛尴尬，小六吹曲子',
      { ...action(yan, 'playPipe', 603, 627, 'flute', 'both'), views: [[610, 617, yan, 'medium']] },
    ],
    [
      640.71,
      mi,
      '夜里追人，刀被一脚踢飞',
      {
        paths: {
          [thief]: [
            [11.54, -4.04, 0.24],
            [640, 647, [11.54, 1.26, -1.34]],
          ],
        },
        actions: [
          on(mi, 'crouch', 637, 650),
          on(thief, 'mask', 636, 754),
          ...fight(thief, xing, 676.6),
          on(xing, 'stagger', 681, 698),
          on(yan, 'crouch', 688, 695),
        ],
        items: [
          hold('sword', xing, 645, 676.6),
          toss('sword', [9.17, 1.25, 0.51], [10.96, 0.07, 1.21], 676.6, 677.92, 1.7),
        ],
        views: [
          [637, 644, mi, 'master'],
          [644, 648, thief, 'master'],
          [675, 679, thief, 'group'],
          [685, 692, xing, 'master'],
        ],
      },
    ],
    [
      817.52,
      yan,
      '急敲门，进店演示醉拳',
      {
        paths: {
          [xing]: [
            [7.93, 0.7, -1.5],
            [765, 770, [3.82, 0.24, -1.36]],
          ],
          [yan]: [
            [9.2, 0.72, -1.56],
            [766, 771, [5.04, 0.68, -1.41]],
          ],
        },
        actions: [on(xing, 'knock', 762, 762.4), on(yan, 'stagger', 813, 844), ...fight(yan, xing, 818.4)],
        items: [hold('cup', yan, 810, 819)],
        views: [
          [761, 765, xing, 'two'],
          [765, 771, yan, 'master'],
          [813, 821, yan, 'master'],
        ],
      },
    ],
    [
      930.02,
      xing,
      '酒后摇晃，听见巷口呼救',
      {
        paths: { 画外音: [[9.12, 0.64, -1.5]] },
        actions: [on(xing, 'stagger', 885, 963), on(yan, 'stagger', 889, 957), on(xing, 'flinch', 964, 966)],
        items: [hold('cup', xing, 886, 946)],
        views: [
          [961, 964, bai, 'group'],
          [964, 967, '画外音', 'master'],
        ],
      },
    ],
    [
      1052.5,
      xing,
      '歹徒扭腕，踉跄倒地',
      {
        actions: [
          on(thief, 'mask', 970, 1144),
          on(xing, 'eat', 979, 984),
          on(thief, 'embrace', 1047, 1053),
          on(xing, 'stagger', 1049, 1056),
          on(xing, 'crouch', 1051, 1060),
        ],
        items: [hold('cup', xing, 976, 985)],
        views: [[1048, 1055, xing, 'master']],
      },
    ],
    [
      1184.7,
      xing,
      '带小六匆匆赶来，摔倒',
      {
        paths: {
          [xing]: [
            [11.56, -3.44, 0.09],
            [1168, 1173, [11.56, 0.77, -0.31]],
          ],
        },
        actions: [
          on(xing, 'stagger', 1181, 1186),
          on(xing, 'recline', 1183, 1187, 0.89, 0.84),
          on(yan, 'reach', 1184, 1187),
        ],
        views: [
          [1168, 1174, xing, 'master'],
          [1181, 1187, xing, 'two', 0],
        ],
      },
    ],
    [
      1263.5,
      lu,
      '传功记，出掌后被背走',
      {
        ensemble: [guo, lu, li, tong, bai],
        actions: [
          on(li, 'sit', 1226, 1243),
          ...hug(tong, li, 1249, 1256),
          on(guo, 'point', 1262, 1266),
          on(lu, 'recoil', 1263, 1266),
          on(bai, 'liftPot', 1271, 1280),
          on(lu, 'lean', 1272, 1280, 0.59),
        ],
        views: [
          [1227, 1243, li, 'master'],
          [1243, 1256, tong, 'group'],
          [1256, 1263, guo, 'master'],
          [1263, 1269, lu, 'master'],
          [1269, 1282, bai, 'master'],
        ],
      },
    ],
    [
      1390.22,
      lu,
      '摸进厨房，藏馒头',
      {
        paths: {
          [lu]: [
            [-0.47, -6.74, 3.1],
            [1297, 1301, [-0.06, -9.7, -1.46]],
            [1301, 1305, [-0.38, -11.07, -1.1]],
          ],
          [guo]: [
            [-1.66, -7.28, 3.09],
            [1302, 1303, [-2.1, -7.37, -1.63]],
            [1303, 1305, [-3.82, -8.11, 2.91]],
            [1305, 1306, [-3.82, -9.75, 0.68]],
          ],
        },
        actions: [
          on(lu, 'crouch', 1296, 1315, 0.63),
          on(guo, 'crouch', 1301, 1311, 0.69),
          on(lu, 'liftPot', 1387, 1423),
          on(bai, 'point', 1419, 1422),
          ...fight(guo, li, 1469),
        ],
        items: [hold('buns', lu, 1387, 1423, 'both')],
        views: [
          [1294, 1301, lu, 'master'],
          [1301, 1307, guo, 'master', 0],
          [1387, 1394, lu, 'medium'],
        ],
      },
    ],
    [
      1484.95,
      yan,
      '小六大吃，老邢闻鸡腿',
      {
        actions: [on(yan, 'eat', 1480, 1510), on(xing, 'eat', 1481, 1490), on(mi, 'selfSlap', 1494, 1496)],
        items: [...hallFood(), hold('bun', xing, 1481, 1490)],
      },
    ],
    [
      1612.71,
      lu,
      '捂着鼻子写字',
      {
        actions: [on(lu, 'scrub', 1606, 1648), on(lu, 'lookDown', 1606, 1648)],
        items: [prop('book', [-3.09, 0.96, -15.29]), hold('brush', lu, 1607, 1649)],
      },
    ],
    [
      1722.7,
      xing,
      '师徒进店',
      {
        ensemble: [tong, xing, mi, yan],
        paths: {
          [xing]: [
            [6.4, 0.65, -1.55],
            [1689, 1693, [3.27, 0.64, -1.23]],
          ],
          [yan]: [
            [7.74, 0.64, -1.55],
            [1690, 1694, [4.62, 0.66, -1.47]],
          ],
        },
        views: [[1689, 1694, yan, 'group']],
      },
    ],
    [
      1797.36,
      tong,
      '院里商量对策',
      { actions: [on(tong, 'point', 1794, 1798), on(guo, 'flinch', 1822, 1825)] },
    ],
    [
      1833.79,
      guo,
      '掌柜交给小郭几文钱',
      {
        actions: [on(tong, 'offer', 1833, 1836), on(guo, 'offer', 1834, 1838)],
        items: [hold('coin', tong, 1833, 1835), hold('coin', guo, 1835, 1839)],
        views: [[1833, 1838, guo, 'insert']],
      },
    ],
    [
      1921.91,
      lu,
      '端两盘菜脚步发虚',
      {
        paths: {
          [lu]: [
            [-4.91, -13.37, 1.52],
            [1920, 1924, [-2.26, -13.81, 2.32]],
          ],
        },
        actions: [on(lu, 'stagger', 1917, 1934, 0.39), on(lu, 'offer', 1916, 1938)],
        items: [hold('bowl', lu, 1917, 1938), hold('bowl', lu, 1917, 1938, 1)],
        views: [[1917, 1925, lu, 'master']],
      },
    ],
    [
      2028.42,
      lu,
      '拿出桶，秀才伏在桌上',
      {
        paths: { [li]: [[1.87, -1.13, 0.05]], [bai]: [[0.65, -1.13, -0.06]] },
        actions: [on(lu, 'lean', 2025, 2043, 0.52), on(bai, 'liftPot', 1981, 1987)],
        items: [hold('pail', bai, 1981, 1987, 'both')],
        views: [[1983, 1988, li, 'two', -0.37]],
      },
    ],
    [
      2297.2,
      mi,
      '点穴喂菜，秀才饿倒爬向馒头',
      {
        actions: [
          on(bai, 'point', 2183, 2185),
          on(mi, 'freeze', 2184, 2223),
          on(tong, 'offer', 2199, 2211),
          on(mi, 'stagger', 2233, 2247),
          on(mi, 'recline', 2246, 2339, 0.85, 1),
          on(lu, 'crouch', 2443, 2455, 1, 0.64),
          on(lu, 'scrub', 2445, 2453),
        ],
        items: [...hallFood(), prop('bun', [1.68, 0.12, 1.91], 2441, 2458)],
        views: [
          [2182, 2187, bai, 'two'],
          [2294, 2299, mi, 'bedside'],
          [2443, 2452, lu, 'master'],
        ],
      },
    ],
  ],
}

export function laterScore(sc) {
  const [t, subject, note, score] = shots[sc.ep][sc.n - 1]
  const cast = [
    ...new Set([...(score.ensemble ?? []), ...sc.cues.flatMap((c) => c.cast ?? c.speaker.split('、'))]),
  ]
  const outfit = {
    [guo]: 'maid',
    [bei]: 'school',
    [tong]: sc.ep === 8 && sc.n > 1 && sc.n < 22 ? 'crimson' : 'peach',
  }
  const views = [...(score.views ?? [])]
  if (!views.some(([a, b]) => a <= t && b > t))
    views.push([Math.max(sc.start, t - 1.18), Math.min(sc.end, t + 1.31), subject, 'two'])
  return { ...score, cast: cast.join(' '), views, outfit, evidence: [[t, note]] }
}
