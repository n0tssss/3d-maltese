import { gait, jump } from './footwork'
import { singleCues, vocalPose } from './cues'
import { smooth, clamp } from './shapes'
const { sin, cos, abs, PI } = Math
// Functions author a pose at full strength. The envelope handles transitions.
// Paw targets are relative to the floor, in the same space as the body mesh.
export function reach(p, side, x, y, z, mix = 1, palm) {
  ;(p.paws ??= [])[side === 1 ? 1 : 0] = { x, y, z, mix, palm }
}
export function both(p, x, y, z, mix = 1, palm) {
  for (const s of [-1, 1]) reach(p, s, s * x, y, z, mix, palm)
}
// Positions on the muzzle use its own local frame. A rubbing paw follows
// the cheeks when the actor glances sideways or tips its head down.
function touchFace(p, side, x, y, padding = 0.184, mix = 1) {
  reach(p, side, x * side, y, padding, mix)
  p.paws[side === 1 ? 1 : 0].face = true
}
function sit(p) {
  p.sit = 1
  p.offset.y = -0.246
  p.reach = 0.79
}
function crouch(p, k) {
  p.stretch = -k * 0.104
  p.offset.y = 1.26 * p.stretch
  p.nod = k * 0.116
}
function nod(p, t) {
  p.nod = 0.165 - 0.19 * cos(6 * t)
}
function lean(p, f) {
  p.tilt = f
  p.roll = f * 0.32
  p.offset.x = -f * 0.49
}
function rest(p) {
  sit(p)
  p.sit = 0.26
  p.reach = 1.17
  p.pitch = 0.23
  p.nod = 0.112
  p.offset.y = -0.262
  p.stretch = -0.16
}
function cover(p) {
  for (const s of [-1, 1]) touchFace(p, s, 0.31, -0.066, 0.193)
  p.nod = 0.223
  p.hold = 0.42
}
function look(p, t) {
  p.turn = 0.49 * sin(2.46 * t)
  p.nod = -0.085 * cos(4.92 * t)
}
export const repertoire = {
  chinPaws: [
    '托腮惊讶',
    3.8,
    (p, t) => {
      sit(p)
      const u = smooth(0.72, 1.04, t)
      const up = smooth(0.18, 0.64, t) * smooth(3.45, 2.98, t)
      for (const s of [-1, 1])
        touchFace(p, s, 0.532 + 0.074 * u, -0.41 + 0.176 * u + 0.023 * sin(t * 8), 0.184, up)
      p.tilt = 0.054 * sin(3.6 * t) * u
      p.nod = 0.144 - 0.185 * u
      p.ear = 0.139 * sin(t * 10) * u
      p.mouth = t < 0.87 ? 'sad' : 'oh'
      p.open = u * (0.864 + 0.11 * sin(6 * t))
      p.round = 1
    },
  ],
  complain: [
    '跺脚抗议',
    5.85,
    (p, t, s) => {
      const beat = smooth(1.37, 1.76, t) * smooth(4.14, 3.8, t)
      const up = smooth(0.1, 0.51, t) * smooth(3.87, 3.44, t)
      const f = t * 10.4
      reach(p, s, s * (1.097 - 0.21 * beat), 1.275 + 0.136 * beat * cos(f), 0.576 + 0.159 * beat, up, 'show')
      p.roll = 0.084 * beat * sin(f)
      p.foot = [0.23 * beat * Math.max(0, sin(f)), 0.23 * beat * Math.max(0, -sin(f))]
      p.tilt = s * (0.166 + 0.057 * sin(f)) * beat
      p.nod = -0.061 + 0.053 * sin(f) * beat
      p.eyes = t < 4.33 ? 'angry' : 'sparkle'
      p.mouth = beat > 0.26 ? 'oh' : 'sad'
      if (beat > 0.26) {
        p.open = 0.77 + 0.182 * sin(2 * f)
        p.round = 1
      }
      p.pool = smooth(4.3, 4.76, t)
      p.ear = -0.145 * p.pool
    },
  ],
  slide: [
    '坐姿滑行',
    3.76,
    (p, t) => {
      sit(p)
      p.pitch = -0.182
      p.hand = [0.87, 0.87]
      p.eyes = t > 2.66 ? 'pinch' : 'dot'
      p.mouth = 'joy'
      p.offset.z = 1.49 * smooth(0.46, 2.67, t)
      p.offset.y += 0.14 * (1 - smooth(1, 2.33, t))
      p.stride = 0.165 * sin(10 * t)
      p.ear = 0.17 * sin(9 * t)
    },
  ],
  jumpTurn: [
    '转身起跳',
    3.5,
    (p, t, s) => {
      const a = smooth(0.4, 1.29, t)
      jump(p, t, 1.56, 0.555, 2)
      p.yaw = s * PI * (a + smooth(2.06, 2.89, t))
      p.stride = 0.4 * sin(9 * t)
      p.tail = 0.83 * sin(13 * t)
      p.ear = 0.46 * cos(7 * t)
    },
  ],
  rocker: [
    '摇摇马',
    4.45,
    (p, t) => {
      sit(p)
      p.sit = 0.158
      p.rocker = 1
      p.rockAngle = sin(t * 7.72)
      p.pitch = 0.194 * p.rockAngle
      p.nod = 0.131 * sin(t * 7.72 - 0.67)
      p.ear = 0.329 * sin(t * 7.72 - 1.55)
      p.offset.y += 0.724 + 0.033 * cos(15.44 * t)
      both(p, 0.569, 0.805, 0.838, 1, 'down')
      p.eyes = 'pinch'
      p.mouth = 'joy'
    },
  ],
  // Small habits
  curious: [
    '左顾右盼',
    4.3,
    (p, t) => {
      look(p, t)
      p.tilt = 0.095 * cos(2.46 * t)
    },
  ],
  sniff: [
    '嗅一嗅',
    3.4,
    (p, t) => {
      p.pitch = 0.186
      p.turn = 0.32 * sin(2.8 * t)
      p.nod = 0.18 + 0.06 * sin(17 * t)
      p.offset.z = 0.22
      p.ear = 0.09 * sin(17 * t)
    },
  ],
  yawn: [
    '打哈欠',
    3.9,
    (p, t) => {
      const k = sin((PI * t) / 3.9) ** 2
      p.eyes = 'sleep'
      p.open = k
      p.round = 0.83
      p.nod = -0.234 * k
      p.spread = 1.5 * k
      touchFace(p, 1, 0.184, -0.235, 0.215, k)
    },
  ],
  scratch: [
    '挠耳朵',
    3.42,
    (p, t, s) => {
      sit(p)
      const rub = smooth(0.21, 0.45, t) * smooth(3.12, 2.76, t)
      const cycle = (t - 0.435) * 17
      p.tilt = -s * (0.163 + rub * (0.051 + 0.025 * cos(cycle - 0.76)))
      reach(
        p,
        s,
        s * (1.027 + 0.049 * sin(cycle) * rub),
        1.935 + 0.138 * cos(cycle) * rub,
        0.303,
        smooth(0.08, 0.43, t) * smooth(3.33, 2.84, t),
        'ear',
      )
      p.ears = [-1, 1].map((side) => (side === s ? rub * 0.245 * cos(cycle - 0.95) : 0))
      p.tail = 0.27 * sin(t * 4.46)
      p.eyes = 'sleep'
    },
  ],
  groom: [
    '洗脸',
    3.63,
    (p, t) => {
      sit(p)
      p.eyes = 'sleep'
      p.nod = 0.143 + 0.065 * sin(7 * t - 0.64)
      p.tilt = 0.073 * cos(3.5 * t)
      for (const s of [-1, 1]) {
        const f = 7 * t + 0.24 * s
        touchFace(p, s, 0.474 + 0.174 * sin(f), -0.223 - 0.237 * cos(f), 0.18 + 0.037 * Math.max(0, -sin(f)))
      }
    },
  ],
  sneeze: [
    '打喷嚏',
    2.87,
    (p, t) => {
      const k = smooth(1.08, 1.24, t) * smooth(1.69, 1.26, t)
      p.pitch = k * 0.28
      p.nod = t < 1.18 ? -0.19 : 0.217 * k
      p.eyes = t < 1.1 ? 'sleep' : k > 0.08 ? 'pinch' : 'dot'
      p.ear = -0.41 * k
      p.open = t < 1.15 ? 0.34 : k
      p.round = 1
      p.spread = 0.56 * k
    },
  ],
  shiver: [
    '发抖',
    2.8,
    (p, t) => {
      p.roll = 0.053 * sin(t * 29)
      p.ear = 0.157 * sin(t * 29)
      p.mouth = 'wobble'
      both(p, 0.29, 1, 0.74, 1, 'chest')
    },
  ],
  wag: [
    '摇尾巴',
    3.6,
    (p, t, s) => {
      p.yaw = s * 1.15 + 0.24 * sin(t * 13)
      p.turn = -s * 0.61
      p.tail = 0.91 * sin(13 * t)
      p.roll = 0.058 * sin(t * 13)
    },
  ],
  ears: [
    '抖耳朵',
    2.6,
    (p, t) => {
      p.ear = 0.338 * sin(t * 19) * (0.54 + 0.46 * cos(6 * t))
      p.tilt = 0.093 * sin(6 * t)
    },
  ],
  shakeOff: [
    '甩水',
    2.47,
    (p, t) => {
      p.turn = 0.5 * sin(19 * t)
      p.yaw = 0.21 * sin(19 * t - 1)
      p.ear = 0.46 * sin(19 * t - 2)
      p.eyes = 'pinch'
      p.spread = 0.47
      p.tail = 0.61 * sin(19 * t - 2.3)
    },
  ],
  nap: [
    '趴着歇',
    Infinity,
    (p, t) => {
      rest(p)
      p.nod += 0.041 * sin(2.1 * t)
      both(p, 0.455, 0.285, 0.783, 1, 'down')
    },
  ],
  doze: [
    '打瞌睡',
    5.2,
    (p, t) => {
      sit(p)
      const u = t % 2.2
      p.nod = 0.29 * smooth(0.2, 1.68, u) * smooth(1.93, 1.68, u)
      p.eyes = u < 1.7 ? 'sleep' : 'dot'
      p.alert = u > 1.7 && u < 2
      p.tilt = 0.1 * sin(t * 2.86)
    },
  ],
  dream: [
    '做美梦',
    5,
    (p, t) => {
      rest(p)
      p.eyes = 'sleep'
      p.tilt = 0.22
      p.stride = 0.27 * sin(t * 14)
      p.tail = 0.55 * sin(t * 11)
      p.open = 0.23 + 0.12 * sin(3 * t)
    },
  ],
  // Footwork
  run: [
    '小跑',
    3.7,
    (p, t) => {
      gait(p, t, 14, 0.76)
      p.offset.z = 1.37 * sin((t * PI) / 3.7) ** 2
      p.pitch = 0.103
      p.lift = 0.181
      p.tailLift = 0.16
      p.turn = 0.1 * sin(3 * t)
    },
  ],
  tiptoe: [
    '踮脚偷走',
    4.65,
    (p, t, s) => {
      gait(p, t, 6, 0.44)
      p.yaw = -s * 0.82
      p.turn = 0.41 * s
      p.offset.x = -s * 0.34 * sin((PI * t) / 4.65)
      p.offset.z = 0.65 * sin((PI * t) / 4.65)
      p.lift = 0.161
      p.reach = 0.82
      p.nod = 0.08
    },
  ],
  backUp: [
    '往后退',
    3.18,
    (p, t) => {
      gait(p, t, 9.7, -0.42)
      p.offset.z = -1.04 * sin((t * PI) / 3.18)
      p.pitch = -0.08
      p.hand = [0.42, 0.42]
    },
  ],
  sideStep: [
    '横着挪',
    3.87,
    (p, t) => {
      gait(p, t, 8, 0.29)
      p.offset.x += 0.48 * sin((2 * PI * t) / 3.87)
      p.spread = 0.88
      p.roll += 0.041 * sin(t * 2.65)
    },
  ],
  stomp: [
    '跺脚',
    2.72,
    (p, t) => {
      const f = 10 * t
      const beat = sin(f)
      p.stepPhase = f
      p.stepWeight = 1
      p.lift = 0.258
      p.roll = 0.074 * beat
      p.offset.x = -0.087 * beat
      p.stretch = -0.046 * Math.pow(cos(f - 0.16), 6)
      p.offset.y = p.stretch * 1.38
      p.nod = 0.094 + 0.052 * cos(2 * f - 0.2)
      p.ear = 0.142 * sin(2 * f - 0.71)
    },
  ],
  leap: [
    '扑向镜头',
    2.64,
    (p, t) => {
      jump(p, t, 1.61, 0.61, 1)
      p.offset.z = 1.31 * smooth(0.21, 1.18, t) * smooth(2.57, 1.52, t)
      p.reach = 1.47
      p.spread = (p.spread || 0) + 0.41
    },
  ],
  bounce: [
    '连蹦',
    3.64,
    (p, t) => {
      jump(p, t, 0.83, [0.286, 0.389, 0.341, 0.22][Math.floor(t / 0.83)] ?? 0, 4)
      p.tilt = 0.175 * sin(4 * t)
      p.ear = 0.211 * cos(7.56 * t)
    },
  ],
  chaseTail: [
    '追尾巴',
    4.9,
    (p, t, s) => {
      gait(p, t, 13, 0.62)
      p.turn = 0.681 * s
      p.yaw = s * 4 * PI * smooth(0.46, 4.1, t)
      p.tail = -s * 0.95
      p.roll = 0.114 * s
      p.nod = 0.21
    },
  ],
  tumble: [
    '侧翻',
    3.86,
    (p, t, s) => {
      p.tumble = true
      p.roll = -s * PI * 2 * smooth(0.61, 3.22, t)
      p.offset.x = s * 0.46 * sin(1.65 * t)
      p.eyes = 'pinch'
      p.stride = 0.42 * sin(11 * t)
      p.reach = 0.99
    },
  ],
  bellyUp: [
    '四脚朝天',
    4.77,
    (p, t) => {
      p.tumble = true
      p.pitch = -1.54 * smooth(0.08, 1.08, t) * smooth(4.58, 3.44, t)
      p.stride = 0.58 * sin(t * 11)
      p.reach = 1.3
      p.roll = 0.146 * sin(t * 6)
      p.tilt = 0.17
    },
  ],
  // Performing
  salute: [
    '敬礼',
    2.48,
    (p, t) => {
      reach(p, 1, 0.745, 2.073, 0.734, 1, 'ear')
      p.tilt = -0.09
      p.nod = -0.06
    },
  ],
  thanks: [
    '鞠躬',
    3.1,
    (p, t) => {
      const b = smooth(0.28, 1.1, t) * smooth(2.65, 1.97, t)
      p.pitch = 0.413 * b
      p.nod = 0.261 * b
      p.eyes = b > 0.55 ? 'sleep' : p.eyes
      both(p, 0.197, 0.86, 0.847, 1, 'together')
    },
  ],
  clap: [
    '鼓掌',
    3.44,
    (p, t) => {
      const f = 12 * (t - 0.138)
      const apart = smooth(-0.76, 0.98, cos(f))
      both(p, 0.152 + 0.416 * apart, 0.961 + 0.05 * sin(f - 0.54), 0.876 - 0.109 * apart, 1, 'together')
      p.nod = 0.046 * sin(f - 0.72)
      p.ear = 0.055 * cos(f - 0.92)
      p.tilt += 0.075 * sin(2.23 * t)
      p.tailLift = 0.13
    },
  ],
  heart: [
    '比心',
    3.61,
    (p, t) => {
      const close = smooth(0.176, 0.511, t) * smooth(3.34, 2.93, t)
      const beat =
        smooth(0.46, 0.82, t) * smooth(1.37, 0.85, t) + 0.65 * smooth(1.44, 1.67, t) * smooth(2.17, 1.71, t)
      both(
        p,
        0.443 - 0.249 * close,
        0.89 + 0.175 * close + 0.088 * beat,
        0.804 + 0.142 * close + 0.105 * beat,
        1,
        'show',
      )
      if (close > 0.81) p.eyes = 'heart'
      p.blush = close
      p.tilt = 0.146 * close
      p.nod = 0.061 * close - 0.125 * beat
      p.hold = 0.63
      p.tailLift = 0.2 * beat
    },
  ],
  cheer: [
    '加油',
    3.62,
    (p, t) => {
      p.hand = [0.71 + 0.5 * sin(8 * t), 0.71 - 0.5 * sin(8 * t)]
      p.spread = 0.61
      p.roll = 0.123 * sin(8 * t)
      crouch(p, 0.36 + 0.36 * cos(16 * t))
    },
  ],
  pointLeft: [
    '向左指',
    2.98,
    (p) => {
      p.turn = -0.33
      reach(p, -1, -1.453, 1.12, 0.18)
      p.tilt = 0.102
    },
  ],
  pointRight: [
    '向右指',
    2.98,
    (p) => {
      p.turn = 0.33
      reach(p, 1, 1.453, 1.12, 0.18)
      p.tilt = -0.102
    },
  ],
  pointUp: [
    '向上看',
    3.13,
    (p, t, s) => {
      p.nod = -0.28
      reach(p, s, 1.154 * s, 2.055 + 0.131 * sin(7 * t), 0.3, 1, 'show')
      p.tilt = -0.136 * s
    },
  ],
  dance: [
    '扭一扭',
    5.7,
    (p, t) => {
      gait(p, t, 6.28, 0.38)
      lean(p, 0.206 * sin(6.28 * t))
      p.yaw = 0.21 * cos(6.28 * t)
      p.hand = [0.6 + 0.49 * cos(t * 6.28), 0.6 - 0.49 * cos(t * 6.28)]
      p.spread = 0.57
    },
  ],
  groove: [
    '跟拍摇摆',
    5.2,
    (p, t) => {
      const s = sin(5.24 * t)
      p.tilt = s * 0.212
      p.roll = -s * 0.122
      p.spread = 1.13
      p.nod = 0.127 * cos(t * 10.48)
      p.stretch = 0.048 * cos(10.48 * t)
    },
  ],
  sing: [
    '唱歌',
    4.9,
    (p, t, s) => {
      reach(p, s, 0.35 * s, 1.49, 0.898, 1, 'ear')
      vocalPose(p, singleCues.sing, t)
      p.nod = -0.123
      p.tilt = 0.189 * sin(4 * t)
      p.hand[s === 1 ? 0 : 1] = 0.48 + 0.39 * sin(t * 4)
    },
  ],
  tap: [
    '敲屏幕',
    3.54,
    (p, t, s) => {
      p.offset.z = 0.87
      reach(p, s, s * 0.56, 1.34, 0.91 + 0.23 * sin(10 * t), 1, 'show')
      p.tilt = 0.137 * s
      p.turn = 0.06 * s
      p.pitch = 0.1
    },
  ],
  listen: [
    '侧耳听',
    3.89,
    (p, t, s) => {
      lean(p, -s * 0.227)
      p.turn = -s * 0.371
      p.ear = 0.291
      reach(p, s, s * 1.266, 1.626, 0.334, 1, 'ear')
    },
  ],
  bye: [
    '双手再见',
    3.28,
    (p, t) => {
      for (const side of [-1, 1]) {
        const f = t * 10.1 + side * 0.36
        reach(p, side, side * (1.044 + 0.112 * cos(f)), 1.28 + 0.088 * sin(f), 0.597, 1, 'show')
      }
      p.tilt = 0.185 * sin(3.5 * t)
      p.nod = 0.081 * sin(7 * t)
    },
  ],
  // Reactions
  hide: [
    '捂脸',
    3.76,
    (p, t) => {
      cover(p)
      p.blush = 1
      p.tilt = 0.123 * sin(3 * t)
      p.eyes = 'sleep'
    },
  ],
  peek: [
    '躲猫猫',
    4.16,
    (p, t) => {
      cover(p)
      const k = smooth(1.31, 1.69, t) * smooth(3.79, 3.33, t)
      touchFace(p, 1, 0.31 + 0.421 * k, -0.066 - 0.243 * k, 0.193 + 0.046 * k)
      p.wink = -1
      p.tilt = 0.149 * k
    },
  ],
  wipe: [
    '擦眼泪',
    4.28,
    (p, t) => {
      sit(p)
      p.eyes = 'sad'
      p.tears = true
      p.mouth = 'sob'
      for (const s of [-1, 1]) {
        const lift = smooth(-0.55, 0.62, s * sin(t * 3.3))
        touchFace(p, s, 0.41 + 0.123 * sin(14 * t), -0.143 + 0.046 * cos(14 * t), 0.197, lift)
      }
      p.nod = 0.12
    },
  ],
  flinch: [
    '吓一跳',
    2.71,
    (p, t) => {
      jump(p, t, 1.61, 0.263, 1)
      p.offset.z = -0.462 * smooth(0.25, 1.12, t) * smooth(2.6, 1.64, t)
      p.alert = t < 1.5
      p.mouth = 'oh'
      p.hand = [0.63, 0.63]
      p.ear = 0.314
    },
  ],
  blowKiss: [
    '飞吻',
    3.25,
    (p, t) => {
      const k = smooth(1.21, 1.79, t)
      p.releaseKiss = k
      reach(p, 1, 0.166 + 0.63 * k, 1.73, 0.981 + 0.132 * k, 1, 'kiss')
      p.eyes = k > 0.55 ? 'heart' : 'sleep'
      p.mouth = k > 0.55 ? 'joy' : 'pout'
      p.blush = 1
      p.tilt = 0.151
    },
  ],
  giggles: [
    '笑弯腰',
    3.83,
    (p, t) => {
      p.pitch = 0.213 + 0.092 * sin(t * 12)
      p.eyes = 'laugh'
      p.mouth = 'wide'
      p.open = 0.71 + 0.26 * sin(t * 12)
      both(p, 0.334, 0.684, 0.708, 1, 'chest')
    },
  ],
  beg: [
    '拜托啦',
    3.7,
    (p, t) => {
      sit(p)
      p.eyes = 'sparkle'
      const bob = (at) => smooth(at - 0.195, at, t) * smooth(at + 0.357, at + 0.057, t)
      const plea = bob(0.83) + bob(1.53) * 0.61 + bob(2.47)
      both(p, 0.189, 1.164 - 0.22 * plea, 0.939 + 0.097 * plea, 1, 'together')
      p.nod = -0.078 + 0.219 * plea
      p.tilt = 0.131 * sin(t * 2.49)
      p.ear = -0.127 * plea
    },
  ],
  sulk: [
    '背过身',
    4.36,
    (p, t, s) => {
      gait(p, t, 12, 0.245, smooth(0.93, 0.77, t) + smooth(3.21, 3.43, t))
      p.yaw = s * 2.79 * smooth(0.09, 0.83, t) * smooth(4.22, 3.35, t)
      p.turn = -s * 0.59
      p.tail = 0.611 * sin(10 * t)
      p.tilt = s * 0.094
      p.mouth = 'sad'
    },
  ],
  poutArms: [
    '抱起手',
    3.46,
    (p, t, s) => {
      const fold = smooth(0.137, 0.505, t) * smooth(3.218, 2.888, t)
      const look = smooth(0.315, 0.663, t) * smooth(3.05, 2.47, t)
      const bounce = 0.066 * smooth(0.57, 0.697, t) * smooth(1.027, 0.7, t)
      reach(p, -s, s * 0.082, 0.76 + bounce, 0.793, smooth(0.022, 0.326, t), 'chest')
      reach(p, s, -s * 0.104, 1.083 + bounce, 0.931, fold, 'chest')
      p.hold = 0.48
      p.nod = -0.139 * look + 0.029 * sin(t * 5)
      p.turn = s * 0.491 * look
      p.tilt = s * 0.09 * look
      p.ear = -0.117 * look
      p.eyes = 'bar'
      p.mouth = 'sad'
    },
  ],
  surpriseSit: [
    '跌坐',
    3.4,
    (p, t) => {
      sit(p)
      p.mouth = 'oh'
      p.pitch = -0.16 - 0.124 * sin(9 * t) * Math.exp(-t)
      p.spread = 0.92
      p.ear = -0.241
    },
  ],
  proud: [
    '挺胸',
    2.98,
    (p, t) => {
      p.pitch = -0.144
      p.stretch = 0.066
      p.nod = -0.098
      p.eyes = 'bar'
      p.turn = 0.26 * sin(3 * t)
      both(p, 0.894, 0.671, 0.475)
    },
  ],
  please: [
    '撒娇',
    4.23,
    (p, t) => {
      lean(p, 0.221 * sin(4 * t))
      p.eyes = 'sparkle'
      p.blush = 1
      p.reach = 1.131
      p.spread = 0.36
      p.offset.z = 0.71
      p.hand = [0.19 + 0.16 * cos(9 * t), 0.19 - 0.16 * cos(9 * t)]
    },
  ],
  think: [
    '思考',
    4.15,
    (p, t, s) => {
      reach(p, s, 0.376 * s, 1.299, 0.857, 1, 'ear')
      p.nod = 0.092
      p.turn = s * 0.27
      p.tilt = 0.122 * cos(t * 2)
      p.question = true
    },
  ],
  nodOff: [
    '惊醒',
    3.57,
    (p, t) => {
      if (t < 2.38) {
        rest(p)
        const doze = smooth(2.38, 2.083, t)
        p.sit *= doze
        p.reach *= doze
        p.pitch *= doze
        p.nod = (0.157 + 0.07 * sin(t * 3.99)) * doze
        p.offset.y *= doze
        p.stretch *= doze
        p.tilt = 0.133 * doze
      }
      if (t >= 2.18) {
        const dy = p.offset.y,
          stretch = p.stretch,
          nod = p.nod
        jump(p, t - 2.18, 1.31, 0.246)
        p.offset.y += dy
        p.stretch += stretch
        p.nod += nod
      }
      p.alert = t > 2.26
      p.eyes = t < 2.18 ? 'sleep' : 'dot'
      p.mouth = t < 2.18 ? 'smile' : 'oh'
    },
  ],
  welcome: [
    '张开怀抱',
    3.48,
    (p, t) => {
      p.spread = 1.24
      p.reach = 0.91
      p.offset.z = 0.53
      p.nod = -0.087
      p.stretch = 0.045 * sin(5 * t)
    },
  ],
}
export function applyMove(p, id, t, s, k) {
  if (k <= 0) return p
  if (id === 'clap') k = smooth(0, 0.222, t) * smooth(3.44, 3.11, t)
  if (['jumpTurn', 'leap', 'flinch', 'bounce'].includes(id))
    k = smooth(0, 0.11, t) * smooth(repertoire[id][1], repertoire[id][1] - 0.29, t)
  const q = { ...p, offset: p.offset.clone(), hand: [...p.hand] }
  repertoire[id][2](q, t, s)
  for (const [key, value] of Object.entries(q)) {
    if (key === 'offset') p.offset.lerp(value, k)
    // A complete revolution ends at the starting orientation. Blend the
    // residual angle at exit so the actor never winds back through 360°.
    else if ((key === 'yaw' || key === 'roll') && Math.abs(value) > PI && k < 1)
      p[key] = (value - 2 * PI * Math.round(value / (2 * PI))) * k
    else if (key === 'stepPhase') p.stepPhase = value
    else if (key === 'paws') p.paws = value.map((a) => a && { ...a, mix: a.mix * k })
    else if (Array.isArray(value)) p[key] = value.map((a, i) => a * k + (p[key]?.[i] || 0) * (1 - k))
    else if (typeof value === 'number' && key !== 'wink') p[key] = (p[key] || 0) * (1 - k) + value * k
    else if (k > 0.19) p[key] = value
  }
}
