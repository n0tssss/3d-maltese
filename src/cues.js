import { barks, barkDuration, jaw } from './synthesis.js'

// Cue times in local animation seconds. [time, sound, gain, actor, rate].
// Actor 0 leads a pair. Repetitions follow the same phase as the motion.
const beats = (name, first, period, count, gain = 0.16, actor = 0) =>
  Array.from({ length: count }, (_, i) => [
    first + i * period,
    name,
    gain * (i % 2 ? 0.84 : 1),
    actor,
    i % 2 ? 1.053 : 0.984,
  ])
const stride = (speed, count, gain = 0.135) =>
  beats('step', Math.PI / speed + 0.046, Math.PI / speed, count, gain)
const hops = (period, count) => [
  ...beats('spring', period * 0.16, period, count, 0.134),
  ...beats('bounce', period * 0.82 + 0.042, period, count, 0.231),
]
const swish = [0.24, 'whoosh', 0.124]
const rub = [0.32, 'fabric', 0.15]
const peek = [1.6, 'pop']
const pat = beats('press', 2.21, (2 * Math.PI) / 7.2, 3, 0.136)
const sneeze = [
  [0.72, 'sniff'],
  [1.19, 'sneeze', 0.238],
]
const steps = stride(12, 4, 0.104)
export const singleCues = {
  wave: [swish, [0.55, 'hello'], [1.72, 'rustle', 0.107]],
  hop: hops(0.72, 3),
  sit: [[0.56, 'bounce', 0.16]],
  walk: stride(10.49, 16),
  bow: beats('fabric', 0.33, 0.91, 2),
  shake: beats('rustle', 0.27, 0.35, 5, 0.113),
  stretch: [rub, [0.68, 'sigh'], [3.34, 'fabric']],
  turn: [swish, ...stride(12, 9)],
  sleep: [
    [0.56, 'bounce', 0.128],
    [1.1, 'sigh', 0.13],
  ],
  chinPaws: [
    [0.42, 'fabric'],
    [0.966, 'ask'],
  ],
  complain: [
    ...beats('step', 1.84, Math.PI / 10.4, 8, 0.214),
    [1.79, 'protest'],
    [3.19, 'woof'],
    [4.51, 'drop', 0.094],
  ],
  slide: [
    [0.61, 'slide'],
    [1.29, 'whoosh'],
    [2.61, 'bounce'],
  ],
  jumpTurn: [...hops(1.56, 2), [0.67, 'whoosh'], [2.22, 'whoosh']],
  rocker: beats('wood', 0.245, Math.PI / 7.72, 10, 0.139),
  curious: [
    [0.55, 'twinkle', 0.103],
    [2.2, 'rustle'],
  ],
  sniff: beats('sniff', 0.453, (2 * Math.PI) / 17, 7, 0.159),
  yawn: [
    [0.73, 'sniff'],
    [1.28, 'howl', 0.19],
    [2.16, 'sigh'],
  ],
  scratch: beats('rustle', 0.52, (2 * Math.PI) / 17, 7, 0.143),
  groom: beats('fabric', 0.44, Math.PI / 7, 7),
  sneeze,
  shiver: beats('rustle', 0.31, 0.216, 10, 0.091),
  wag: beats('whoosh', 0.5, (2 * Math.PI) / 13, 6, 0.092),
  ears: beats('rustle', 0.33, Math.PI / 3, 2, 0.18),
  shakeOff: [
    ...beats('rustle', 0.272, Math.PI / 19, 12, 0.128),
    [0.5, 'drop', 0.124],
    [0.98, 'drop', 0.088, 0, 1.26],
  ],
  nap: [rub, [0.79, 'sigh']],
  doze: [
    [0.46, 'sigh'],
    [1.82, 'pop', 0.093],
    [3.05, 'sigh'],
  ],
  dream: [rub, [1.52, 'hushed', 0.18], [3.11, 'twinkle', 0.086]],
  run: stride(14, 15),
  tiptoe: stride(6, 8, 0.078),
  backUp: stride(9.7, 9),
  sideStep: stride(8, 9),
  stomp: stride(10, 7, 0.235),
  leap: [
    [0.25, 'spring'],
    [0.54, 'whoosh'],
    [1.34, 'bounce', 0.27],
  ],
  bounce: hops(0.83, 4),
  chaseTail: [...stride(13, 18), [1.41, 'whoosh'], [3.13, 'whoosh']],
  tumble: [
    [0.5, 'rustle'],
    [1.08, 'whoosh'],
    [1.96, 'fabric'],
    [3.14, 'bounce'],
  ],
  bellyUp: [
    [0.36, 'whoosh'],
    [1.03, 'bounce'],
    [2.39, 'fabric'],
    [3.81, 'rustle'],
  ],
  salute: [swish, [0.48, 'twinkle']],
  thanks: [rub, [1.03, 'jingle', 0.109], [2.26, 'fabric']],
  clap: beats('slap', Math.PI / 12 + 0.197, Math.PI / 6, 6, 0.168),
  heart: [rub, [0.57, 'shine']],
  cheer: [...beats('spring', 0.37, Math.PI / 4, 4, 0.122), [1.52, 'excited']],
  pointLeft: [swish, [0.421, 'pop']],
  pointRight: [swish, [0.421, 'pop', 0.18, 0, 1.12]],
  pointUp: [swish, [0.453, 'twinkle']],
  dance: [...stride(6.28, 10), ...beats('wood', 0.296, 1, 5, 0.141)],
  groove: beats('wood', 0.36, Math.PI / 5.24, 8),
  sing: [
    [0.37, 'hello'],
    [1.19, 'howl'],
    [2.29, 'excited'],
    [3.34, 'howl', 0.283, 0, 1.12],
  ],
  tap: beats('knock', 0.22, Math.PI / 5, 5, 0.168),
  listen: [rub, [0.62, 'jingle', 0.098]],
  bye: [...beats('whoosh', 0.31, Math.PI / 6, 5, 0.095), [0.51, 'hello']],
  hide: [rub, [0.54, 'press']],
  peek: [rub, peek, [1.84, 'woof'], [3.51, 'fabric']],
  wipe: [[0.35, 'drop'], ...beats('fabric', 0.88, Math.PI / 3.3, 4)],
  flinch: [
    [0.29, 'spring'],
    [0.424, 'woof'],
    [1.33, 'bounce'],
  ],
  blowKiss: [rub, [1.61, 'kiss'], [1.78, 'shine']],
  giggles: [
    [0.43, 'excited'],
    [1.65, 'hello'],
    [2.6, 'woof'],
  ],
  beg: [rub, [0.67, 'cuddle'], [2.19, 'hushed']],
  sulk: [
    [0.37, 'whoosh'],
    [0.81, 'step'],
    [3.64, 'whoosh'],
  ],
  poutArms: [rub, [0.54, 'press']],
  surpriseSit: [
    [0.34, 'bounce'],
    [0.47, 'woof'],
  ],
  proud: [rub, [0.59, 'jingle']],
  please: [
    [0.37, 'spring'],
    [0.92, 'cuddle'],
    [2.54, 'ask'],
  ],
  think: [
    [0.51, 'press'],
    [1.12, 'twinkle', 0.113],
  ],
  nodOff: [
    [0.61, 'sigh'],
    [2.38, 'spring'],
    [2.5, 'woof'],
    [3.29, 'bounce'],
  ],
  welcome: [swish, [0.61, 'hello']],
  present: [[0.45, 'rustle'], [1.16, 'shine'], ...stride(10.74, 20, 0.092), [5.85, 'fabric']],
}
export const pairCues = {
  highFive: [...steps, [1.38, 'whoosh'], [1.744, 'slap', 0.29], [1.84, 'shine'], [2.42, 'woof', 0.25, 1]],
  hug: [...steps, [1.39, 'fabric'], [1.69, 'press'], [2.08, 'hushed', 0.24, 1], [3.54, 'fabric']],
  nuzzle: [...steps, [1.44, 'fabric'], [2.17, 'press'], [2.84, 'hushed'], [3.6, 'fabric']],
  nose: [...steps, [1.417, 'kiss'], [1.59, 'twinkle']],
  handInHand: [...stride(9.17, 15), [1.37, 'press']],
  comfort: [[0.47, 'whim', 0.253, 1], [1.63, 'fabric'], ...pat, [3.82, 'hushed'], [4.52, 'hello', 0.24, 1]],
  lean: [...steps, [1.492, 'fabric'], [2.14, 'sigh'], [3.718, 'sigh', 0.127, 1], [5.91, 'fabric']],
  patHead: [...steps, ...pat, [3.18, 'hushed', 0.249, 1]],
  squeezeBy: [
    [0.55, 'rustle'],
    [1.41, 'press'],
    [2.18, 'woof', 0.201, 1],
    [3.47, 'rustle'],
  ],
  bump: [...steps, [1.29, 'bounce', 0.321], [1.53, 'woof'], [1.88, 'bounce'], [3.11, 'hello', 0.22, 1]],
  chase: [
    ...stride(14, 27, 0.108),
    [0.627, 'hello'],
    [2.29, 'whoosh'],
    [3.415, 'woof', 0.28, 1],
    [4.27, 'whoosh'],
  ],
  hideBehind: [
    [0.48, 'rustle'],
    [1.21, 'step'],
    [2.51, 'pop'],
    [2.63, 'hello'],
    [4.48, 'rustle'],
  ],
  boo: [rub, [2.01, 'woof'], [2.45, 'spring'], [2.66, 'woof', 0.25, 1], [3.51, 'bounce']],
  sneezeTogether: [...sneeze, ...sneeze.map(([t, k, g]) => [t + 2.295, k, g, 1])],
  mirror: [
    swish,
    [0.843, 'whoosh', 0.116, 1],
    [2.91, 'pop'],
    [3.5, 'pop', 0.18, 1],
    [4.57, 'shine'],
    [5.18, 'twinkle'],
  ],
  relay: Array.from({ length: 7 }, (_, i) =>
    hops(0.72 / 1.61, 1).map(([t, n, v]) => [t + i * 0.75, n, v, i % 2]),
  ).flat(),
  duet: [
    [0.37, 'hello'],
    [1.35, 'howl'],
    [2.851, 'excited', 0.29, 1],
    [3.92, 'howl', 0.31, 1],
    [5.29, 'hello'],
    [5.367, 'hello', 0.244, 1],
    [6.072, 'woof'],
    [6.113, 'woof', 0.244, 1],
    ...beats('slap', 0.529, Math.PI / 6, 4, 0.132, 1),
    ...beats('slap', 3.229, Math.PI / 6, 4, 0.132),
  ],
  together: [...stride(5.88, 10), ...beats('wood', 0.31, 1.07, 5, 0.168, 1), [4.34, 'jingle']],
  celebrate: [...hops(0.83 / 0.824, 4), [0.37, 'excited', 0.261, 1], [2.63, 'shine'], [3.17, 'hello']],
  greet: [
    [0.47, 'hello'],
    [1.16, 'fabric'],
    [1.76, 'twinkle'],
    [2.34, 'woof', 0.243, 1],
  ],
  secret: [...steps, [1.34, 'hushed'], [2.042, 'cuddle', 0.171], [3.47, 'pop'], [4.243, 'hello', 0.254, 1]],
  request: [
    ...beats('wood', 0.287, 0.518, 10, 0.117, 1),
    [0.621, 'ask'],
    [3.34, 'protest'],
    ...beats('step', 3.4, Math.PI / 10.4, 7, 0.163),
    [5.94, 'drop'],
    [6.71, 'hushed', 0.229, 1],
  ],
  race: [
    [0.61, 'slide'],
    [2.02, 'slide', 0.18, 1],
    [2.61, 'bounce'],
    [4.04, 'bounce', 0.2, 1],
  ],
  apology: [
    rub,
    [1.03, 'hushed'],
    [2.23, 'twinkle'],
    [3.46, 'fabric'],
    [4.03, 'press'],
    [4.36, 'cuddle', 0.221, 1],
  ],
}
// Sampled playback and GLB baking also need the quiet gaps between calls.
export function vocalPose(pose, list, t, role = 0) {
  pose.open = pose.round = 0
  for (const [start, name, , side = 0, rate = 1] of list) {
    if (side !== role || !Object.hasOwn(barks, name)) continue
    const elapsed = (t - start) * rate
    if (elapsed >= 0 && elapsed <= barkDuration(name)) {
      ;[pose.open, pose.round] = jaw(name, elapsed)
      break
    }
  }
}
export function cueEvents(list, previous, now, lead, partner) {
  if (!list) return
  for (const [time, name, gain, side, rate] of list)
    if (previous < time && time <= now) (side ? partner : lead).emit('sound', { name, gain, rate, time })
}
