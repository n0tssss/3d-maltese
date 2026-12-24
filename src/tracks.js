import { barks, effects } from './synthesis'
import { expressions, movements } from './characters'
import { clamp } from './shapes'
export const controls = {
  headTilt: ['歪头', -40, 40],
  nod: ['点头', -35, 35],
  look: ['转头', -58, 58],
  leftArm: ['左爪', -25, 95],
  rightArm: ['右爪', -25, 95],
  spread: ['展开', -15, 90],
  leftEar: ['左耳', -38, 38],
  rightEar: ['右耳', -38, 38],
  tail: ['摆尾', -66, 66],
  yaw: ['转身', -360, 360],
  roll: ['倾斜', -30, 30],
  pitch: ['俯身', -38, 38],
  stride: ['迈步', -40, 40],
  sit: ['坐下', 0, 100],
  jump: ['跳高', 0, 110],
  x: ['左右', -210, 210],
  z: ['前后', -160, 160],
  open: ['开口', 0, 100],
  round: ['圆唇', 0, 100],
  blush: ['腮红', 0, 100],
}
const D = Math.PI / 180
export function validateMotion(input) {
  if (!input || typeof input !== 'object') throw Error('动作需要 JSON 对象')
  const { version = 1, name, duration, keyframes, loop = false, base } = input
  if (base !== undefined && (typeof base !== 'string' || !Object.hasOwn(movements, base)))
    throw Error('基础动作不存在')
  if (
    version !== 1 ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 80 ||
    typeof loop !== 'boolean'
  )
    throw Error('请检查版本、名称或循环选项')
  if (!Number.isFinite(duration) || duration < 0.1 || duration > 180)
    throw Error('时长应在 0.1 到 180 秒之间')
  if (!Array.isArray(keyframes) || !keyframes.length || keyframes.length > 2000)
    throw Error('需要 1 到 2000 个关键帧')
  let last = -1
  const keys = keyframes.map((f) => {
    if (!f || !Number.isFinite(f.time) || f.time < 0 || f.time <= last || f.time > duration)
      throw Error('关键帧时间应递增且在时长内')
    last = f.time
    const out = { time: f.time }
    for (const [key, value] of Object.entries(f)) {
      if (key === 'time') continue
      if (
        (key === 'expression' && typeof value === 'string' && Object.hasOwn(expressions, value)) ||
        (key === 'ease' && ['smooth', 'linear', 'hold'].includes(value)) ||
        (key === 'sound' &&
          typeof value === 'string' &&
          (Object.hasOwn(barks, value) || Object.hasOwn(effects, value))) ||
        (key === 'event' && typeof value === 'string' && value.length <= 120) ||
        (Object.hasOwn(controls, key) &&
          Number.isFinite(value) &&
          value >= controls[key][1] &&
          value <= controls[key][2])
      )
        out[key] = value
      else throw Error('无效的关键帧字段 ' + key)
    }
    return out
  })
  return { version, name, duration, loop, base, keyframes: keys }
}
export function sampleMotion(motion, t) {
  const result = {}
  for (const key of [...Object.keys(controls), 'expression']) {
    let prev, next
    for (const f of motion.keyframes) {
      if (f[key] === undefined) continue
      if (f.time <= t) prev = f
      else {
        next = f
        break
      }
    }
    if (!prev && !next) continue
    if (key === 'expression') {
      if (prev) result.expression = prev.expression
      continue
    }
    if (!prev) prev = { time: 0, [key]: 0 }
    if (!next || prev.ease === 'hold') {
      result[key] = prev[key]
      continue
    }
    let a = clamp((t - prev.time) / (next.time - prev.time))
    if (prev.ease !== 'linear') a = a * a * (3 - 2 * a)
    result[key] = prev[key] + a * (next[key] - prev[key])
  }
  return result
}
export function applyFrame(p, f) {
  p.action = true
  if (f.expression) Object.assign(p, expressions[f.expression])
  for (const [src, to] of Object.entries({
    headTilt: 'tilt',
    nod: 'nod',
    look: 'turn',
    yaw: 'yaw',
    roll: 'roll',
    pitch: 'pitch',
    spread: 'spread',
    tail: 'tail',
    stride: 'stride',
  })) {
    if (src in f) p[to] = f[src] * D
  }
  if ('leftEar' in f || 'rightEar' in f) p.ears = [(f.leftEar || 0) * D, (f.rightEar || 0) * D]
  for (const [i, key] of ['leftArm', 'rightArm'].entries())
    if (key in f) {
      p.hand[i] = f[key] / 76
      if (p.paws) p.paws[i] = null
    }
  if ('sit' in f) {
    p.sit = f.sit / 100
    p.offset.y = -0.246 * p.sit
  }
  if ('x' in f) p.offset.x = f.x / 100
  if ('z' in f) p.offset.z = f.z / 100
  if ('jump' in f) p.offset.y += f.jump / 100
  for (const key of ['open', 'round', 'blush']) if (key in f) p[key] = f[key] / 100
  return p
}
export function events(p) {
  const listeners = new Map()
  p.on = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, new Set())
    listeners.get(name).add(fn)
    return () => listeners.get(name)?.delete(fn)
  }
  p.emit = (type, detail = {}) => {
    for (const fn of [...(listeners.get(type) || [])]) fn({ actor: p, type, ...detail })
  }
  const dispose = p.dispose
  p.dispose = () => {
    listeners.clear()
    dispose()
  }
}
