import { pairCues, vocalPose } from './cues'
import { neutral, perform } from './actor'
import { expressions } from './characters'
import { reach, both } from './repertoire'
import { smooth } from './shapes'

export const pairs = {
  highFive: ['击掌', 3.9],
  hug: ['抱一抱', 5.6],
  nuzzle: ['蹭脸', 5.3],
  nose: ['碰鼻尖', 4.25],
  handInHand: ['牵爪散步', 5.7],
  comfort: ['哄一哄', 6.8],
  lean: ['靠着睡', 7],
  patHead: ['摸摸头', 5.6],
  squeezeBy: ['挤一挤', 4.4],
  bump: ['撞个满怀', 4.42],
  chase: ['追逐', 6.6],
  hideBehind: ['躲到背后', 5.9],
  boo: ['吓一跳', 4.6],
  sneezeTogether: ['喷嚏传染', 5.65],
  mirror: ['有样学样', 6.64],
  relay: ['轮流蹦', 5.3],
  duet: ['对唱', 7],
  together: ['双人舞', 6.1],
  celebrate: ['一起庆祝', 4.51],
  greet: ['迎宾', 4.34],
  secret: ['悄悄话', 5.91],
  request: ['也想玩', 8.39],
  race: ['滑梯接力', 6.09],
  apology: ['和好啦', 6.15],
}
const { sin, abs, PI, cos } = Math
// All offsets are calculated from the actors' current home positions.
// The two dogs keep independent poses even when they share a contact target.
export function duo(id, a, b, t) {
  const end = pairs[id][1]
  const side = a.home.x < b.home.x ? 1 : -1
  const cx = (a.home.x + b.home.x) * 0.5,
    cz = (a.home.z + b.home.z) * 0.5
  const range = (lo, hi, inTime = 0.45, outTime = inTime) =>
    smooth(lo, lo + inTime, t) * smooth(hi, hi - outTime, t)
  const together = range(0.13, end - 0.08, 1.06)
  const beat = range(1.12, end - 0.62, 0.54)
  const result = new Map()
  for (const pet of [a, b]) {
    const first = pet === a,
      s = first ? side : -side,
      p = neutral()
    result.set(pet, p)
    p.action = true
    const face = (name) => Object.assign(p, expressions[name])
    const move = (name, time) => perform(p, name, Math.max(time, 0), s)
    const rest = 2 * Math.atan2(pet.rest.y, pet.rest.w)
    const place = (gap, angle = 0.22, z = 0, k = together) => {
      p.offset.x = (cx - s * gap * 0.5 - pet.home.x) * k
      p.offset.z = (cz + z - pet.home.z) * k
      p.yaw = (angle * s - rest) * k
      const walk = 4 * k * (1 - k)
      if (walk > 0.001) {
        p.stepPhase = t * 12
        p.stepWeight = walk
        p.stride = 0.305 * cos(12 * t) * walk
        p.offset.y += 0.068 * sin(t * 12) ** 2 * walk
        p.roll += 0.05 * sin(t * 12) * walk
      }
      p.turn = s * 0.127 * k
    }
    function cheek(resting) {
      place(resting ? 1.964 : 2.135, 0.055, resting ? (pet.white ? 0.133 : -0.133) : first ? 0.13 : -0.13)
      p.tilt = -s * (0.138 + 0.054 * sin(5 * t)) * beat
      p.turn = 0
      p.ear = (resting ? (pet.white ? 0.08 : 0.047) : -0.166) * beat
      p.blush = resting ? 0 : 0.8 * beat
      if (beat > 0.4) p.eyes = resting ? 'sleep' : 'laugh'
      if (resting) {
        p.sit = beat
        p.offset.y -= 0.246 * beat
        p.reach = 0.854 * beat
        if (!pet.white) {
          const cuddle = range(1.56, end - 0.74, 0.79)
          p.yaw += 0.798 * s * cuddle
          // Swing the near sole forward and tuck the far foot under the shared space.
          p.footYaw = [-1, 1].map((side) => -s * (side === s ? 0.817 : -0.156) * cuddle)
          p.footSlide = [-1, 1].map((side) => (side === s ? 0.068 : 0.047) * cuddle)
          p.turn -= 0.189 * s * cuddle
          reach(p, -s, -s * 0.247, 1.128 + 0.022 * sin(3 * t), 0.882, cuddle, 'cuddle')
          reach(p, s, s * 0.887, 0.945, 0.31, cuddle)
          p.tail = 1.09 * s * cuddle + 0.085 * sin(t * 5)
          p.tailLift = 0.18 * cuddle
          if (t < 3.38) p.eyes = 'dot'
        }
        p.nod = beat * ((pet.white ? 0.36 : 0.117) + 0.032 * sin(t * 2.3))
        const asleep = range(3.29, end - 0.69, 0.85)
        p.tilt = s * (pet.white ? -0.083 : 0.108) * beat - s * asleep * 0.175
        p.nod += asleep * 0.103
        if (pet.white) {
          p.yaw -= 0.205 * s * beat
          p.turn = 0.289 * s * beat
          reach(p, s, s * 0.865, 0.978, 0.492, beat)
          p.stretch = -0.009 * beat
          p.offset.y -= 0.064 * beat
        }
      } else if (first) p.mouth = 'joy'
    }
    switch (id) {
      case 'highFive':
      case 'handInHand': {
        const five = id === 'highFive',
          tap = five ? range(1.38, 2.15, 0.258, 0.342) : beat
        place(2.51, 0, five ? 0 : sin((t * PI) / end) * 0.96)
        if (!five) {
          p.stepPhase = t * 9.17
          p.stepWeight = together
          p.stride = 0.397 * cos(t * 9.17) * together
          p.offset.y = 0.128 * abs(p.stride)
        }
        if (five) {
          const up = range(first ? 0.66 : 0.855, 2.966, 0.501, 0.55)
          const recoil = range(1.79, 2.45, 0.215, 0.318)
          const windup = range(1.07, 1.57, 0.249, 0.166)
          reach(
            p,
            s,
            s * (0.879 + 0.2 * tap - 0.098 * windup - 0.095 * recoil),
            1.122 + 0.227 * tap + 0.194 * recoil,
            0.399,
            up,
            'meet',
          )
          p.turn = s * 0.345 * together
          p.tilt = s * (0.094 * windup - 0.106 * recoil)
          p.ear = 0.191 * sin(17 * (t - 1.772)) * recoil
          p.nod = 0.075 * windup - 0.126 * recoil
          if (t > 1.77 && t < 2.93) face('laugh')
        } else {
          reach(p, s, s * (1.018 + 0.046 * tap), 0.753, 0.332, tap, 'hold')
          p.turn = s * 0.136 * together
        }
        if (!five) {
          p.tilt = -0.09 * sin(4.58 * t)
          face('happy')
        }
        break
      }
      case 'hug': {
        const hold = range(first ? 0.84 : 1.075, end - (first ? 0.74 : 0.97), 0.628, 0.54)
        const squeeze = range(1.66, 3.98, 0.62, 0.72)
        const stroke = first ? range(2.73, 3.79, 0.454, 0.53) : 0
        place(1.942 - 0.096 * squeeze, 1.512, first ? 0.046 : -0.046)
        p.turn = -s * (0.693 + 0.056 * squeeze) * beat
        p.tilt = -s * (0.09 * hold + 0.068 * squeeze)
        p.blush = beat
        p.eyes = squeeze > 0.16 ? 'sleep' : 'dot'
        p.nod = (0.043 + 0.036 * sin(t * 3.22)) * hold
        const y = 0.928 + (first ? 0.176 : -0.157) + 0.023 * sin(4 * t)
        reach(
          p,
          -s,
          -s * (0.69 - 0.119 * squeeze - (first ? 0.095 : -0.084)),
          y + stroke * 0.138,
          1.165 + 0.128 * squeeze,
          hold,
          'hug',
        )
        reach(
          p,
          s,
          s * (0.888 - 0.116 * squeeze + (first ? 0.095 : -0.084)),
          y - 0.025,
          1.158 + 0.121 * squeeze,
          hold,
          'hug',
        )
        p.tail = 0.42 * sin(8 * t) * hold
        break
      }
      case 'nuzzle':
        cheek(false)
        break
      case 'lean':
        cheek(true)
        break
      case 'nose':
        place(2.41 - 0.475 * beat, 1.564)
        p.turn = 0
        p.nod = 0.025 * sin(6 * t)
        if (beat > 0.81) {
          p.eyes = 'sleep'
          p.blush = 0.94
        }
        break
      case 'patHead':
      case 'comfort': {
        const pat = id === 'patHead'
        place(pat ? 2.14 : 2.084, first ? 0.52 : 0, first ? 0.539 : 0)
        if (first) {
          p.turn = s * 0.238 * beat
          p.nod = 0.29 * beat
          const pulse = (1 + cos(7.2 * t)) * 0.5
          reach(p, s, s * (pat ? 1.102 : 1.117), (pat ? 1.912 : 1.364) + 0.147 * pulse, 0.456, beat, 'pat')
          if (beat > 0.4) face('happy')
        } else {
          p.sit = beat
          p.reach = beat
          p.offset.y -= 0.245 * beat
          if (!pat && t < 3.19) face(t < 2.06 ? 'cry' : 'watery')
          else if (beat > 0.4) face(pat ? 'shy' : 'laugh')
          p.tilt = beat * s * 0.135
          p.nod = beat * (pat ? 0.219 + 0.046 * sin(7.2 * t) : 0.094)
        }
        break
      }
      case 'bump': {
        const collide = range(0.44, 2.03, 0.86, 0.67)
        place(3.22 - 1.44 * collide, 0.79 * collide)
        if (t > 1.41) {
          face(t < 2.912 ? 'surprise' : 'laugh')
          move('surpriseSit', t - 1.41)
          if (t > 2.912) p.mouth = 'joy'
        } else p.stride = sin(t * 13) * 0.57
        break
      }
      case 'squeezeBy': {
        const k = range(0.51, 3.81, 0.94)
        place(2.81 - 0.83 * k, first ? -0.79 : 0.15)
        p.offset.x += side * 0.387 * range(1.29, 3.96, 0.6)
        p.roll = -side * 0.148 * k
        if (beat > 0.23) face(first ? 'giggle' : 'stunned')
        break
      }
      case 'chase': {
        const angle = 2 * PI * smooth(0.24, end - 0.28, t)
        place(2.968 * cos(angle), 0, s * 1.338 * sin(angle))
        p.yaw = (s > 0 ? angle : angle - PI) * together - rest * together
        p.stepPhase = t * 14
        p.stepWeight = together
        p.stride = 0.669 * sin(p.stepPhase) * together
        p.offset.y = abs(p.stride) * 0.167
        p.pitch = 0.1 * together
        face(first ? 'giggle' : 'happy')
        break
      }
      case 'hideBehind': {
        const k = range(0.18, 5.72, 1.24)
        const peek = range(2.06, 4.71, 0.65)
        place(2.86 - 0.64 * k, 0, first ? -1.37 : 0.753)
        p.offset.x += (first ? side : side) * k * (first ? 1.73 - 1.124 * peek : 0.603)
        if (first) {
          p.tilt = s * 0.26 * peek
          p.offset.y += 0.392 * peek
          p.eyes = 'laugh'
        } else {
          p.turn = s * 0.536 * sin(t * 2) * beat
          if (beat > 0.26) face('puzzled')
        }
        break
      }
      case 'boo':
        place(2.615, 0.39)
        if (first) {
          if (t < 1.91) move('hide', t * 1.59)
          else {
            move('welcome', t - 1.91)
            face('laugh')
          }
        } else if (t > 2.15) {
          move('flinch', t - 2.15)
          face('shocked')
        }
        break
      case 'sneezeTogether':
        place(2.957, 0.55)
        if (first || t > 2.295) move('sneeze', first ? t : t - 2.295)
        if (!first && t > 1.32 && t < 2.21) face('shocked')
        if (first && t > 3.61) face('giggle')
        break
      case 'mirror': {
        const u = t - (first ? 0 : 0.594)
        place(2.88, 0.24)
        if (u > 0 && u < 2.1) move('salute', u * 1.21)
        else if (u > 2.1 && u < 4.13) move('peek', (u - 2.1) * 2.04)
        else if (u > 4.13) move('heart', (u - 4.13) * 1.84)
        break
      }
      case 'relay': {
        const u = t - (first ? 0 : 0.75)
        if (u > 0) move('hop', (u % 1.5) * 1.61)
        p.turn = s * 0.287
        if (p.offset.y > 0.16) face('laugh')
        break
      }
      case 'duet': {
        const sing = t > 5.17 || t < 2.74 === first
        if (sing) {
          move('sing', 0.42 + (t % 2.67))
          vocalPose(p, pairCues.duet, t, first ? 0 : 1)
          p.eyes = t > 5.17 ? 'laugh' : 'dot'
        } else {
          p.turn = s * 0.265
          p.nod = 0.162 * sin(t * 5.19)
          move('clap', (t % 2.7) + 0.31)
        }
        break
      }
      case 'together':
        move(first ? 'dance' : 'groove', t * (first ? 0.936 : 0.852))
        face('laugh')
        break
      case 'celebrate':
        move(first ? 'bounce' : 'cheer', 0.824 * t)
        face(first ? 'laugh' : 'sparkle')
        break
      case 'greet':
        move(first ? 'bye' : 'thanks', t - (first ? 0.0 : 0.61))
        face('happy')
        break
      case 'secret':
        place(2.227, first ? 0.96 : 0, first ? 0.223 : 0)
        if (first) {
          reach(p, s, 0.389 * s, 1.464, 0.83, beat, 'ear')
          vocalPose(p, pairCues.secret, t)
          p.tilt = -s * 0.14 * beat
        } else {
          p.ear = 0.312 * beat
          p.tilt = -s * 0.193 * beat
          if (t > 3.33) face(t < 4.16 ? 'shocked' : 'giggle')
        }
        break
      case 'request':
        if (first) {
          p.turn = 0.14 * s
          if (t < 1.56) face('sparkle')
          else if (t < 6.911) move('complain', t - 1.56)
          else face('watery')
        } else if (t < 5.66) move('rocker', t * 0.786)
        else {
          place(2.361, 0.57, 0, range(5.61, 8.34, 0.764))
          p.turn = s * 0.456
          face('worried')
          reach(p, s, s * 1.176, 1.059, 0.493, range(6.2, 8.38))
        }
        break
      case 'race':
        move('slide', t - (first ? 0 : 1.41))
        p.ear = 0.173 * cos(7 * t)
        break
      case 'apology':
        if (t < 3.015) {
          if (first) move('thanks', t)
          else face(t < 1.82 ? 'angry' : 'shy')
        } else {
          cheek(false)
          p.offset.multiplyScalar(smooth(3.012, 3.931, t))
        }
        break
    }
  }
  return result
}
