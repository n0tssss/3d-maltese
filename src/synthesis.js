// Each call uses recordings from the local bank. The notes set onset, length,
// pitch multiplier and articulation. The same score drives the jaw and audio.
export const barks = {
  woof: { label: '汪一声', text: '汪！', notes: [[0, 0.248, 1]] },
  hello: {
    label: '打招呼',
    text: '汪汪！',
    notes: [
      [0, 0.176, 1.07],
      [0.217, 0.204, 0.96],
    ],
  },
  ask: {
    label: '好奇',
    text: '呜汪？',
    notes: [
      [0, 0.26, 0.81, 'whine'],
      [0.34, 0.175, 1.14],
    ],
  },
  excited: {
    label: '好开心',
    text: '汪汪汪！',
    notes: [
      [0, 0.157, 1],
      [0.182, 0.167, 1.13],
      [0.411, 0.181, 1.22],
    ],
  },
  cuddle: {
    label: '撒娇',
    text: '呜～汪',
    notes: [
      [0, 0.427, 0.96, 'whine'],
      [0.49, 0.185, 0.89, 'soft'],
    ],
  },
  whim: {
    label: '委屈',
    text: '呜呜…',
    notes: [
      [0, 0.35, 1.08, 'whine'],
      [0.376, 0.472, 0.84, 'whine'],
    ],
  },
  protest: {
    label: '不服气',
    text: '汪！汪！',
    notes: [
      [0, 0.184, 0.88, 'ruff'],
      [0.347, 0.165, 0.93, 'ruff'],
    ],
  },
  hushed: { label: '轻轻叫', text: '呜汪…', notes: [[0, 0.261, 0.79, 'soft']] },
  howl: { label: '仰头嗷', text: '嗷呜～', notes: [[0, 0.753, 0.91, 'howl']] },
}
const { sin, cos, PI, exp, min, max } = Math
const tau = PI * 2
const unit = (x) => min(1, max(0, x))
export function barkDuration(id) {
  const last = barks[id].notes.at(-1)
  return last[0] + last[1]
}
export function jaw(id, t) {
  for (const [at, d, , style] of barks[id].notes) {
    const u = (t - at) / d
    if (u < 0 || u >= 1) continue
    const held = style === 'whine' || style === 'howl'
    const a = held ? (style === 'howl' ? 0.86 : 0.49) : style === 'soft' ? 0.66 : 1
    return [
      a * unit(u / (held ? 0.24 : 0.14)) * unit((1 - u) / (held ? 0.32 : 0.47)) * (0.89 + 0.11 * sin(u * PI)),
      held ? 0.84 : unit(1.7 * u - 0.83),
    ]
  }
  return [0, 0]
}
export const sampleRate = 32000
function generator(seed) {
  let n = seed | 0
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0
    return n / 2147483648
  }
}
// Resonator for the foley noise layers.
function band(width) {
  const r = exp((-PI * width) / sampleRate)
  let z = 0,
    z2 = 0
  return (x, hz) => {
    const out = (1 - r) * x + 2 * r * cos((tau * hz) / sampleRate) * z - r * r * z2
    z2 = z
    z = out
    return out
  }
}
// Layers: offset, length, starting and final frequency, relative gain,
// exciter (sine, noise or mallet), fraction spent on the attack, decay.
const taps = [
  [0, 0.106, 213, 89, 0.67],
  [0.002, 0.081, 875, 395, 0.53, 'air'],
  [0.006, 0.056, 418, 185, 0.21],
]
const swish = [
  [0, 0.235, 880, 2020, 0.57, 'air', 0.48, 2],
  [0.061, 0.181, 2300, 825, 0.303, 'air', 0.21, 2],
]
const cloth = [
  [0, 0.254, 947, 619, 0.67, 'air', 0.32, 2.5],
  [0.04, 0.17, 2411, 1389, 0.22, 'air', 0.36, 2],
]
const bellHit = (hz, t = 0, v = 1) => [
  [t, 0.48, hz, hz, 0.68 * v, 'mallet'],
  [t, 0.32, hz * 2.72, hz * 2.72, 0.107 * v],
]
export const effectLabels = {
  step: '脚步',
  bounce: '落地',
  slap: '击掌',
  knock: '敲敲',
  pop: '啵',
  press: '软爪',
  fabric: '绒毛摩擦',
  whoosh: '挥动',
  slide: '滑行',
  jingle: '小铃铛',
  shine: '星光',
  twinkle: '叮咚',
  wood: '木马',
  spring: '弹跳',
  sniff: '吸鼻子',
  sigh: '呼气',
  sneeze: '打喷嚏',
  kiss: '亲亲',
  drop: '水滴',
  rustle: '扑簌',
}
export const effects = {
  step: taps,
  bounce: [
    [0, 0.19, 201, 58, 0.92],
    [0.009, 0.116, 630, 186, 0.51, 'air'],
    [0.046, 0.141, 192, 69, 0.38],
  ],
  slap: [
    [0, 0.108, 1660, 923, 1.14, 'air'],
    [0.006, 0.054, 3125, 2052, 0.97, 'air'],
    [0.014, 0.075, 870, 552, 0.55, 'air'],
    [0.007, 0.098, 523, 290, 0.32],
    [0.015, 0.087, 281, 102, 0.455],
  ],
  knock: [
    [0, 0.11, 741, 679, 0.47, 'mallet'],
    [0, 0.119, 370, 296, 0.57, 'mallet'],
    [0, 0.026, 1790, 1193, 0.9, 'air'],
  ],
  pop: [
    [0, 0.095, 285, 1062, 0.78, 'sine', 0.16, 2],
    [0.006, 0.049, 910, 1810, 0.26, 'air'],
  ],
  press: [[0, 0.094, 497, 226, 0.64], [0.016, 0.12, 233, 560, 0.35, 'sine', 0.42, 2], ...cloth],
  fabric: cloth,
  whoosh: swish,
  slide: [
    [0, 0.78, 1376, 328, 0.62, 'air', 0.34, 1.5],
    [0, 0.67, 891, 293, 0.167, 'sine', 0.18, 1.6],
  ],
  jingle: [...bellHit(1568, 0, 0.41), ...bellHit(2093, 0.057, 0.34), ...cloth],
  shine: [...bellHit(988, 0, 0.54), ...bellHit(1319, 0.084, 0.55), ...bellHit(1568, 0.168, 0.44)],
  twinkle: [...bellHit(784, 0, 0.58), ...bellHit(1175, 0.113, 0.48)],
  wood: [[0, 0.16, 565, 409, 0.5, 'mallet'], [0.007, 0.081, 880, 714, 0.18], ...taps],
  spring: [
    [0, 0.184, 225, 592, 0.61, 'sine', 0.17, 2],
    [0.002, 0.086, 168, 146, 0.38, 'air'],
  ],
  sniff: [], // Played from a recorded breath in audio.js
  sigh: [
    [0, 0.63, 1290, 482, 0.54, 'air', 0.13, 3],
    [0.04, 0.46, 670, 272, 0.31, 'air', 0.28, 2],
  ],
  sneeze: [
    [0, 0.143, 1690, 2840, 0.95, 'air', 0.08, 3],
    [0.067, 0.305, 2413, 640, 0.99, 'air', 0.09, 4],
    [0.012, 0.161, 725, 202, 0.49],
  ],
  kiss: [
    [0, 0.089, 1310, 2510, 0.61, 'air', 0.82, 5],
    [0.068, 0.097, 722, 1255, 0.5, 'sine', 0.16, 3],
  ],
  drop: [
    [0, 0.16, 722, 1607, 0.65, 'sine', 0.07, 5],
    [0.018, 0.136, 461, 855, 0.28],
  ],
  rustle: [
    [0, 0.162, 533, 1434, 0.6, 'air', 0.15, 3],
    [0.026, 0.148, 2126, 1064, 0.53, 'air', 0.12, 3],
  ],
}
export function renderEffect(id, white = false) {
  if (!Object.hasOwn(effects, id) || !effects[id].length) throw Error('Unknown sound ' + id)
  const seconds = max(...effects[id].map(([at, d]) => at + d))
  const data = new Float32Array(Math.ceil(seconds * sampleRate))
  const random = generator(white ? 39861 : 14629)
  for (const [at, d, f, g, v, type, attack = 0.035, decay = 5] of effects[id]) {
    const filter = band(1190)
    let phase = 0
    for (let j = 0; j < d * sampleRate; j++) {
      const u = j / (d * sampleRate),
        hz = f + (g - f) * (2 - u) * u
      phase += (tau * hz) / sampleRate
      const value =
        type === 'air'
          ? filter(random(), hz)
          : sin(phase) + (type === 'mallet' ? 0.24 * sin(phase * 2.04) : 0)
      const fade = min(1, u / attack) * exp(-decay * max(0, u - attack)) * unit((1 - u) * 8)
      data[Math.round(at * sampleRate) + j] += v * fade * value
    }
  }
  let peak = 0.001
  for (const x of data) peak = max(peak, Math.abs(x))
  const scale = 0.69 / max(0.84, peak)
  for (let i = 0; i < data.length; i++) data[i] *= scale
  return data
}
