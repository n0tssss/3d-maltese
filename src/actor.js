import { wardrobe } from './wardrobe'
import { singleCues, cueEvents } from './cues'
import { events, validateMotion, sampleMotion, applyFrame } from './tracks'
import { colliders } from './physics'
import { gait, jump } from './footwork'
import { reach, repertoire, applyMove } from './repertoire'
import { createPuppy } from './puppy'
import { expressions, movements } from './characters'
import { animate, prepare } from './motion'
import { expression } from './face'
import { smooth, v, clamp } from './shapes'

export function neutral() {
  return {
    action: false,
    hand: [0, 0],
    roll: 0,
    pitch: 0,
    yaw: 0,
    turn: 0,
    tilt: 0,
    nod: 0,
    stretch: 0,
    offset: v(),
    eyes: 'dot',
    mouth: 'smile',
    blush: 0,
  }
}
const { sin, cos, PI } = Math
export function perform(pose, clip, t, side = 1) {
  const p = pose
  if (!clip || clip === 'idle') return p
  const end = movements[clip][1]
  const k = smooth(0, 0.38, t) * (Number.isFinite(end) ? smooth(end, end - 0.44, t) : 1)
  p.action = true
  if (Object.hasOwn(repertoire, clip)) return applyMove(p, clip, t, side, k)
  switch (clip) {
    case 'wave': {
      const lift = smooth(0.09, 0.49, t) * smooth(2.64, 2.04, t)
      const beat = smooth(0.35, 0.62, t) * smooth(2.2, 1.94, t)
      const f = (t - 0.52) * 10.2 + 0.14 * sin(t * 5)
      reach(
        p,
        side,
        side * (1.08 + 0.141 * cos(f) * beat),
        1.285 + 0.095 * sin(f) * beat,
        0.575 + 0.058 * cos(f) * beat,
        lift,
        'show',
      )
      p.turn += side * k * (0.09 + 0.034 * sin(4.2 * t))
      p.tilt -= side * k * (0.11 + 0.053 * sin(4.7 * t - 0.67))
      p.ear = 0.067 * sin(f - 0.68) * beat
      p.offset.x = -0.062 * side * lift
      p.nod = 0.062 * sin(f * 0.5) * beat
      break
    }
    case 'hop': {
      jump(p, t, 0.72, [0.33, 0.447, 0.306][Math.floor(t / 0.72)] ?? 0, 3)
      p.tilt += side * 0.066 * sin(4.35 * t) * (p.air || 0)
      break
    }
    case 'walk': {
      gait(p, t, 10.49, 0.425, k)
      const u = (t * 2 * PI) / end
      p.offset.x += 0.15 * sin(u) * k
      p.offset.z = 0.59 * (1 - cos(u))
      p.yaw = 0.21 * sin(u + 0.57) * k
      break
    }
    case 'bow': {
      const beat = (at, depth) => depth * smooth(at - 0.27, at, t) * smooth(at + 0.53, at + 0.1, t)
      const bow = beat(0.39, 0.283) + beat(1.29, 0.214)
      p.nod += bow - 0.057 * k
      p.pitch = 0.142 * bow
      p.ear = -0.052 * cos(7 * t) * k
      break
    }
    case 'shake': {
      const strength = smooth(0.03, 0.34, t) * smooth(2.14, 1.37, t)
      p.turn = 0.354 * sin(9 * t - 0.56) * strength
      p.tilt = 0.073 * sin(9 * t - 1.19) * strength
      p.ears = [-1, 1].map((s) => s * 0.212 * sin(9 * t - 1.92) * strength)
      break
    }
    case 'stretch': {
      const long = smooth(0.36, 1.47, t) * smooth(3.6, 2.38, t)
      const curl = smooth(0, 0.4, t) * smooth(1.08, 0.43, t)
      p.spread = 1.51 * long
      p.reach = 0.36 * long + 0.42 * curl
      p.nod += 0.118 * curl - 0.206 * long
      p.stretch = 0.085 * long - 0.054 * curl
      p.offset.y = 1.38 * p.stretch
      p.tilt += side * 0.067 * long * sin(2.5 * t)
      if (long > 0.67) p.eyes = 'sleep'
      break
    }
    case 'turn':
      gait(p, t, 12, 0.338, k)
      p.yaw = side * 2 * PI * smooth(0.18, 2.74, t)
      p.turn += side * 0.244 * k * cos((t * PI) / end)
      p.spread = 0.43 * k
      break
    case 'sit':
    case 'sleep':
      p.sit = smooth(0.08, 0.724, t)
      p.offset.y = -0.246 * p.sit - 0.027 * smooth(0.55, 0.69, t) * smooth(0.98, 0.72, t)
      p.nod += 0.098 * sin(PI * p.sit)
      p.nod += 0.063 * p.sit
      p.reach = p.sit * 0.78
      if (clip === 'sleep') {
        p.eyes = 'sleep'
        p.nod += 0.13 + 0.047 * sin(t * 1.96)
        p.tilt += side * 0.146
        p.mouth = 'smile'
      }
      break
    case 'present':
      p.gift = smooth(0.12, 1.17, t) * smooth(end, end - 1.09, t)
      p.reach = 1.366 * k
      p.hold = k
      p.nod += 0.321 * (k - p.gift)
      p.stepPhase = 10.74 * t
      p.stepWeight = p.gift
      p.stride = 0.4 * sin(p.stepPhase) * p.gift
      p.offset.z = 0.61 * sin((t * PI) / end) ** 2
      p.roll = 0.064 * sin(10.74 * t) * p.gift
      p.offset.y = 0.056 * Math.abs(p.stride)
      break
  }
  return p
}

/** A character can be mounted in any Three.js scene without the bedroom, menu, or camera. */
export function createActor(kind, options = {}) {
  const p = createPuppy(kind, options)
  wardrobe(p)
  p.root.position.x = options.x ?? 0
  p.root.position.z = options.z ?? 0
  prepare(p)
  events(p)
  p.colliders = colliders(p)
  const library = new Map()
  p.loadMotion = async (data) => {
    if (typeof data === 'string') {
      const response = await fetch(data)
      if (!response.ok) throw Error('Failed to load motion ' + response.status)
      data = await response.json()
    }
    const motion = validateMotion(data)
    const key =
      Object.hasOwn(movements, motion.name) || motion.name === 'custom' ? 'user/' + motion.name : motion.name
    library.set(key, motion)
    return key
  }
  p.overlay = null
  p.layer = (frame) => {
    p.overlay =
      frame && validateMotion({ name: 'layer', duration: 1, keyframes: [{ ...frame, time: 0 }] }).keyframes[0]
    return p
  }
  let current = null,
    prevTime = -1,
    rate = 1
  if (options.yaw !== undefined) p.rest.setFromAxisAngle(v(0, 1, 0), options.yaw)
  p.root.quaternion.copy(p.rest)
  let clock = 0,
    started = 0,
    custom = null
  p.emotion = 'smile'
  p.clip = 'idle'
  p.voice = null
  p.setExpression = (name) => {
    if (!Object.hasOwn(expressions, name)) throw Error('Unknown expression ' + name)
    p.emotion = name
    p.emit('expression', { name })
    p.touched = -10
    p.freeAt = -10
    p.lastLook = clock
    const e = expressions[name]
    expression(p, e.eyes, e.mouth, e.wink, 0, e)
    return p
  }
  p.play = (clip, options = {}) => {
    if (typeof clip !== 'function' && !Object.hasOwn(movements, clip) && !library.has(clip))
      throw Error('Unknown movement ' + clip)
    if (p.clip !== 'idle') p.emit('interrupt', { name: p.clip })
    p.steps = null
    rate = clamp(Number(options.speed) || 1, 0.1, 4)
    prevTime = -1
    current = library.get(clip)
    custom = typeof clip === 'function' ? clip : null
    p.clip = custom ? 'custom' : clip
    started = clock
    p.emit('start', { name: p.clip })
    p.freeAt = -10
    p.lastLook = clock
    return p
  }
  p.setMouth = (open, round = 0) => {
    p.voice = open == null ? null : { open: clamp(open), round: clamp(round) }
    return p
  }
  function applyMotion(pose, motion, t) {
    const base = motion.base
    if (base) {
      const end = movements[base][1]
      perform(pose, base, Number.isFinite(end) ? (end * t) / motion.duration : t, p.s)
    }
    return applyFrame(pose, sampleMotion(motion, t))
  }
  function score(name, start, end, length) {
    if (!Object.hasOwn(singleCues, name)) return
    const d = movements[name][1]
    const k = length && Number.isFinite(d) ? d / length : 1
    cueEvents(singleCues[name], start * k, end * k, p)
  }
  function keyedSounds(motion, from, to) {
    for (const key of motion.keyframes) {
      if (key.time <= from || key.time > to) continue
      if (key.event) p.emit('keyframe', { name: key.event, time: key.time })
      if (key.sound) p.emit('sound', { name: key.sound, time: key.time })
    }
  }
  p.preview = (motion, t = 0, audible = false) => {
    if (audible && motion) {
      const from = p.scrub && t >= p.scrub.t && (p.scrub.t > 0 || p.scrub.audible) ? p.scrub.t : -1
      score(motion.base, from, t, motion.duration)
      keyedSounds(motion, from, t)
    }
    p.scrub = motion ? { motion, t, audible } : null
    return p
  }
  p.poseAt = (state, clip, seconds) => {
    const pose = Object.assign(neutral(), expressions[state])
    if (state === 'cry') {
      pose.tilt = 0.043 * sin(9 * seconds)
      pose.nod = 0.094 + 0.036 * sin(15 * seconds)
      pose.open = 0.56 + 0.32 * sin(12 * seconds)
      pose.round = 1
    }
    if (state === 'puzzled') pose.tilt += 0.036 * sin(3.1 * seconds)
    if (state === 'laugh') pose.nod = 0.043 * sin(11 * seconds)
    if (clip === 'custom') custom(pose, seconds, p)
    else if (library.has(clip)) applyMotion(pose, library.get(clip), seconds)
    else perform(pose, clip, seconds, p.s)
    return pose
  }
  p.update = (dt, { pose, other = {}, pointer = null, time = clock + dt } = {}) => {
    dt = clamp(dt, 0, 0.08)
    clock = time
    p.now = time
    const elapsed = (clock - started) * rate
    const local = current?.loop ? elapsed % current.duration : elapsed
    if (local < prevTime) {
      if (current) {
        score(current.base, prevTime, current.duration, current.duration)
        keyedSounds(current, prevTime, current.duration)
      }
      prevTime = -1
    }
    if (!pose?.action && !p.scrub) score(current ? current.base : p.clip, prevTime, local, current?.duration)
    if (current) keyedSounds(current, prevTime, local)
    prevTime = local
    if (
      !custom &&
      p.clip !== 'idle' &&
      !current?.loop &&
      local > (current?.duration ?? movements[p.clip][1])
    ) {
      const name = p.clip
      p.clip = 'idle'
      current = null
      p.emit('finish', { name })
    }
    const live = pose?.action ? pose : p.poseAt(p.emotion, p.clip, local)
    if (p.scrub) applyMotion(live, p.scrub.motion, p.scrub.t)
    if (p.overlay) applyFrame(live, p.overlay)
    if (p.voice) {
      live.open = p.voice.open
      live.round = p.voice.round
      live.mouth = 'smile'
      live.nod += 0.069 * p.voice.open
      live.turn += 0.04 * sin(6 * clock)
      live.action = true
    }
    animate(p, other, live, clock, dt, pointer)
    p.colliders.update()
    return live
  }
  return p
}
export { validateMotion, sampleMotion, applyFrame, controls } from './tracks'
export { contactSolver } from './physics'
export { characters, expressions, movements } from './characters'

export { outfits, accessories } from './wardrobe'
