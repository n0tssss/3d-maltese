import { orientPalm } from './palms'
import { plant } from './footwork'
import { bindAngle, shoulderX, hipX, shoulderY } from './skin'
import * as T from 'three'
import { clamp, smooth, v, pi } from './shapes'
import { expression } from './puppy'
function foley(p, name, gain, rate = 1) {
  p.emit?.('sound', { name, gain, rate })
}
const Q = T.Quaternion,
  Y = v(0, 1, 0)
const tmp = v(),
  rot = new Q()
const eased = (f, dt) => 1 - Math.exp(-f * dt)
const sin = Math.sin

export function prepare(p) {
  const s = Math.sign(p.root.position.x) || 1
  Object.assign(p, {
    s,
    home: p.root.position.clone(),
    velocity: v(),
    spin: v(),
    phase: p.white ? 2.3 : 0.1,
    rest: new Q().setFromAxisAngle(Y, -Math.sign(p.root.position.x) * 0.144),
    goal: new Q(),
    hitTime: -10,
    reaction: '',
    touched: -10,
    freeAt: -10,
    lastNoise: -10,
    squash: 0,
    wobble: 0,
    impact: 0,
    lastLook: 0,
  })
  p.root.quaternion.copy(p.rest)
  p.groundY = 1.46
}

// A handful of rounded supports follow the toy as it tumbles. The lowest
// point depends on orientation, including when an ear is touching the floor.
function support(p) {
  const n = tmp.copy(Y).applyQuaternion(rot.copy(p.root.quaternion).invert())
  const x = Math.abs(n.x),
    y = n.y,
    z = n.z
  const skull = 0.948 - 0.69 * y
  const feet = 0.336 + 1.1 * y + 0.422 * x - 0.064 * z
  const ears = p.white ? 0.386 - 1.26 * y + 0.991 * x : 0.25 - 1.0 * y + 1.136 * x
  const arm = 0.232 + 0.733 * y + 0.97 * x - 0.048 * z
  const tail = p.white ? 0.176 + 0.84 * y + 0.66 * z : 0.165 + 0.61 * y + 0.932 * z
  return Math.max(feet, skull, ears, arm, tail, 0.735 + 0.47 * y) + 0.024
}
function spring(p, to, dt, k, drag) {
  const pos = p.root.position
  p.velocity.addScaledVector(tmp.subVectors(to, pos), dt * k)
  p.velocity.multiplyScalar(Math.exp(-drag * dt))
  pos.addScaledVector(p.velocity, dt)
}
export function beginGrab(hit, point, now) {
  const p = hit.object.ownerPuppy
  const { part, side } = hit.object.userData
  let anchor = p.root.worldToLocal(hit.point.clone())
  let area = part
  if (part === 'body' && anchor.y < -0.87) area = 'foot'
  const s = side || Math.sign(anchor.x) || 1
  const g = (p.grab = {
    area,
    side: s,
    anchor,
    point: point.clone(),
    start: point.clone(),
    startTime: now,
    delta: v(),
    velocity: v(),
    last: now,
    travel: 0,
    carry: false,
    hang: 0,
    base: p.root.position.clone(),
    facing: p.root.quaternion.clone(),
    swipe: 0,
  })
  p.velocity.setScalar(0)
  p.spin.setScalar(0)
  p.reaction =
    area === 'collar' || area === 'tail' || area === 'foot'
      ? 'oh'
      : area === 'ear'
        ? 'wink'
        : area === 'face' && Math.abs(anchor.x) < 0.13
          ? 'oh'
          : area === 'arm'
            ? 'wave'
            : area === 'body'
              ? 'joy'
              : 'pinch'
  p.touched = now
  p.which = s
  foley(p, area === 'collar' ? 'jingle' : 'press', 0.165)
  p.emit?.('grab', { part: g.area, side: s })
  return g
}
export function moveGrab(p, point, now) {
  const g = p.grab
  const dt = clamp(now - g.last, 0.009, 0.12)
  const step = point.clone().sub(g.point)
  g.velocity.lerp(step.clone().divideScalar(dt).clampLength(0, 10), 0.49)
  g.point.copy(point)
  g.last = now
  g.delta.subVectors(point, g.start)
  g.travel += step.length()
  p.touched = now
  const face = g.area === 'head' || g.area === 'face'
  const distance = g.delta.length()
  if (
    !g.carry &&
    (distance > (face ? 0.53 : g.area === 'collar' ? 0.135 : 0.235) || g.delta.y > (face ? 0.31 : 0.155))
  ) {
    g.carry = true
    foley(p, g.area === 'arm' ? 'woof' : 'hushed', 0.24)
  }
  if (g.carry) return
  g.swipe += step.length()
  if (g.swipe > 0.15 && now - p.lastNoise > 0.182) {
    g.swipe = 0
    p.lastNoise = now
    foley(p, g.area === 'collar' ? 'fabric' : 'press', 0.09, p.white ? 1.38 : 1.08)
    if (g.area === 'head' || g.area === 'face')
      p.reaction = g.travel > 0.7 ? 'laugh' : Math.abs(g.anchor.x) > 0.36 ? 'wink' : 'pinch'
  }
}
export function release(p, now) {
  const g = p.grab
  if (!g) return
  p.freeAt = now
  p.touched = now
  if (g.carry) {
    const speed = g.velocity.multiplyScalar(clamp(1 - (now - g.last) * 9)).clampLength(0, 6)
    p.velocity.copy(speed).multiplyScalar(0.58)
    p.spin
      .crossVectors(g.anchor.clone().applyQuaternion(p.root.quaternion), speed)
      .multiplyScalar(0.84)
      .clampLength(0, 5.5)
    p.reaction = 'oh'
    foley(p, 'whoosh', 0.17, p.white ? 1.15 : 0.95)
  } else {
    p.spin.setScalar(0)
    p.velocity.setScalar(0)
    p.freeAt = -10
    p.wobble = -0.45
    if (g.travel < 0.12) {
      foley(p, g.area === 'face' || g.area === 'tail' ? 'woof' : 'pop', 0.217)
      if (g.area === 'head') p.reaction = Math.abs(g.anchor.x) < 0.235 ? 'laugh' : 'wink'
      if (g.area === 'body') p.reaction = 'joy'
    } else foley(p, 'whoosh', 0.118, 1.1)
  }
  p.grab = null
  p.emit?.('release', { part: g.area, carried: g.carry })
  if (g.travel < 0.12) {
    p.emit?.('click', { part: g.area })
    p.emit?.('pet:' + g.area, { side: g.side })
  }
}

// Rotate the vector from the centre of mass to the picked surface toward
// the suspension point. A collar supports the shoulders, a toe inverts the toy.
function hold(p, g, dt, now) {
  const root = p.root
  const height = g.delta.y
  const sidePull = Math.hypot(g.delta.x, g.delta.z)
  const sway = g.velocity.clone().multiplyScalar(clamp(1 - (now - g.last) * 6))
  const hang = clamp(Math.max(height, sidePull * 0.72) * 1.9)
  g.hang += (hang - g.hang) * eased(10, dt)
  let lever = g.anchor.clone()
  if (g.area === 'collar') lever.set(lever.x * 0.52, 1, 0.074 * lever.z)
  if (g.area === 'head' || g.area === 'face') {
    lever.z *= 0.36
    lever.y = Math.max(0.73, lever.y)
  }
  if (g.area === 'body') lever.set(lever.x * 0.56, 0.62, lever.z * 0.23)
  if (g.area === 'arm') lever.y *= 0.23
  lever.normalize().applyQuaternion(g.facing)
  const up = v(0.094 * sway.x, 1, 0.094 * sway.z).normalize()
  const q = new Q().setFromUnitVectors(lever, up).multiply(g.facing)
  p.goal.copy(g.facing).slerp(q, g.hang)
  root.quaternion.slerp(p.goal, eased(9, dt))
  const offset = g.anchor.clone().applyQuaternion(root.quaternion)
  const goal = g.point.clone().sub(offset)
  const stretch = g.area === 'collar' ? 0.206 : g.area === 'ear' ? 0.18 : 0.107
  goal.y -= stretch * g.hang
  goal.x = clamp(goal.x, -4, 4)
  goal.z = clamp(goal.z, -3, 3)
  goal.y = clamp(goal.y, support(p), 5)
  spring(p, goal, dt, 440, 29)
  root.position.y = Math.max(root.position.y, support(p) - 0.023)
}
function physics(p, dt, t, pose) {
  const root = p.root,
    pos = root.position
  const g = p.grab
  const age = t - p.freeAt
  const loose = !g && age < 0.54
  if (g?.carry) {
    hold(p, g, dt, t)
  } else if (loose) {
    p.spin.multiplyScalar(Math.exp(-1.65 * dt))
    if (p.spin.length() > 0.01)
      root.quaternion.premultiply(rot.setFromAxisAngle(tmp.copy(p.spin).normalize(), dt * p.spin.length()))
    p.velocity.y -= 16.5 * dt
    pos.addScaledVector(p.velocity, dt)
    const ground = support(p)
    if (pos.y < ground) {
      pos.y = ground
      if (p.velocity.y < -0.97) {
        p.impact = clamp(-p.velocity.y * 0.21)
        if (t - p.hitTime > 0.17) {
          foley(p, 'bounce', 0.195 * p.impact, p.white ? 1.15 : 0.94)
          p.emit?.('land', { speed: -p.velocity.y })
          p.hitTime = t
          p.wobble = -1.25 * p.impact
        }
      }
      p.velocity.y = Math.max(0, -p.velocity.y * 0.286)
      p.velocity.x *= 0.86
      p.velocity.z *= 0.86
      p.spin.multiplyScalar(0.88)
    }
    pos.x = clamp(pos.x, -4, 4)
    pos.z = clamp(pos.z, -3, 3)
  } else {
    const home = p.home.clone().add(pose.offset)
    const q = new Q().setFromEuler(new T.Euler(pose.pitch, pose.yaw, pose.roll)).multiply(p.rest)
    if (g) {
      home.addScaledVector(g.delta, 0.105)
      const delta = g.delta.clone().applyQuaternion(rot.copy(p.rest).invert())
      q.premultiply(new Q().setFromEuler(new T.Euler(-delta.y * 0.22, delta.x * 0.37, -delta.x * 0.29)))
    }
    root.quaternion.slerp(q, eased(age < 1 ? 6.8 : 18, dt))
    spring(p, home, dt, age < 1.54 ? 107 : 433, age < 1.54 ? 14.9 : 32)
    if (age < 1.5 || pose.tumble) pos.y = Math.max(pos.y, support(p) - 0.022)
  }
  if (pose.tumble) pos.y = support(p)
  p.groundY = support(p)
  p.wobble += (-p.squash * 228 - p.wobble * 14) * dt
  p.squash += p.wobble * dt
  const k = p.squash + pose.stretch
  root.scale.set(1 - k * 0.55, 1 + k, 1 - k * 0.55)
}

function connect(node, start, end) {
  const axis = end.clone().sub(start)
  node.position.lerpVectors(start, end, 0.5)
  node.scale.y = (axis.length() + 0.282) / 0.64
  node.quaternion.setFromUnitVectors(Y, axis.normalize())
}

export function animate(p, other, pose, t, dt, pointer) {
  const g = p.grab,
    s = p.s
  const age = t - p.touched,
    free = t - p.freeAt
  const busy = g?.carry || free < 0.86
  const drive = busy ? 1 : 0
  const phase = p.phase
  const idle = sin(t * 2.54 + phase)
  const tick = t + phase
  const blink = Math.max(0, 1 - Math.abs(((tick + Math.sin(t * 0.38) * 0.38) % 4.18) - 3.52) / 0.107)
  const gaze = pointer?.gaze?.get(p)
  const focus = gaze ? 1 : pointer ? clamp(1 - (t - pointer.time) * 0.26) : 0
  const interest = other.grab?.carry ? 1 : 0
  const ease = eased(6, dt)
  let eyes = pose.eyes,
    mouth = pose.mouth,
    wink = pose.wink || 0
  let turn = -s * interest * 0.35 + (gaze?.turn ?? focus * (pointer?.x || 0) * 0.13)
  let tilt = gaze?.nod ?? focus * (pointer?.y || 0) * -0.1
  let roll = s * 0.031 + sin(t * 1.37 + phase) * 0.019 + interest * s * 0.123
  let joy = pose.blush,
    wave = 0
  if (interest > 0.2 && t - other.grab.startTime < 0.64) mouth = 'oh'
  if (g || (!pose.action && age < 0.71)) {
    joy = 1
    const r = p.reaction
    if (r === 'joy') {
      mouth = 'joy'
      eyes = 'laugh'
    }
    if (r === 'laugh') {
      mouth = 'joy'
      eyes = 'pinch'
    }
    if (r === 'pinch') eyes = 'pinch'
    if (r === 'wink') wink = p.which
    if (r === 'oh') mouth = 'oh'
    if (r === 'wave') {
      wave = 1
      mouth = 'joy'
    }
    if (g && !g.carry) {
      const delta = g.delta.clone().applyQuaternion(rot.copy(p.rest).invert())
      const face = g.area === 'head' || g.area === 'face' || g.area === 'ear'
      if (face) {
        roll += p.which * 0.112 - delta.x * 0.39
        tilt -= delta.y * 0.32
        turn += delta.x * 0.29
      }
    }
  }
  if (busy) {
    joy = 0.19
    mouth = g?.area === 'arm' ? 'joy' : 'oh'
    eyes = t - p.hitTime < 0.21 ? 'pinch' : 'dot'
    turn = 0
    tilt = 0
    roll = 0
  } else if (free < 1.37) {
    eyes = 'sad'
    mouth = 'sad'
  } else if (free < 1.92) {
    eyes = 'laugh'
    mouth = 'joy'
  } else if (!g && !pose.action && p.emotion === 'smile' && t - Math.max(p.touched, p.lastLook) > 30) {
    eyes = 'sleep'
    tilt = 0.16
    roll = s * 0.13
  }
  if (focus > 0.05 || pose.action || interest) p.lastLook = t
  if (pose.action && !g) {
    turn = tilt = 0
    roll = 0
  }
  expression(p, eyes, mouth, wink, blink, { ...pose, time: t })
  const steps = Math.max(1, Math.ceil(dt * 110))
  for (let i = 0; i < steps; i++) physics(p, dt / steps, t, pose)
  const spring = eased(13, dt)
  if (busy || pose.stepPhase == null || pose.sit) p.steps = null
  const blend = (x, y) => x + (y - x) * spring
  p.neck.position.y = 1.43 + idle * 0.014
  p.neck.rotation.set(
    blend(
      p.neck.rotation.x,
      tilt + pose.nod + 0.015 * sin(2 * t + phase) + clamp(p.velocity.y * 0.028, -0.12, 0.12),
    ),
    blend(p.neck.rotation.y, turn + pose.turn),
    blend(p.neck.rotation.z, roll + pose.tilt),
  )
  p.wagPhase = (p.wagPhase ?? phase) + dt * (5.6 + 8.4 * smooth(0.16, 0.58, joy))
  const wag = sin(p.wagPhase) * (0.31 + joy * 0.32) * (1 - drive * 0.83)
  p.tail.rotation.y = blend(p.tail.rotation.y, pose.tail ?? wag)
  p.tail.rotation.x = 0.09 * sin(4.1 * t) + joy * 0.21 + (pose.tailLift || 0)
  // A wag follows the rump's arc. Pivoting in place can bury the whole
  // short brush inside the back when the character turns to cuddle.
  if (!p.white) {
    const sweep = p.tail.rotation.y * 0.577
    p.tail.position.set(-0.72 * sin(sweep), 0.65, -0.606 * Math.cos(sweep))
  }
  for (let [i, side] of [
    [0, -1],
    [1, 1],
  ]) {
    const sit = pose.sit || 0,
      stride = pose.stride || 0,
      leg = p.legs[i]
    const planted = pose.stepPhase != null && !sit && !busy
    const swing = planted ? Math.max(0, side * Math.cos(pose.stepPhase)) * pose.stepWeight : 0
    leg.rotation.order = 'YXZ'
    leg.rotation.y = blend(leg.rotation.y, side * sit * 0.322 + (pose.footYaw?.[i] || 0))
    leg.rotation.x = blend(leg.rotation.x, -sit * 1.505 + side * stride * (planted ? 0.31 : 1))
    leg.rotation.z = blend(leg.rotation.z, side * (sit * 0.048 + Math.abs(stride) * 0.06))
    leg.position.z = blend(
      leg.position.z,
      0.084 +
        (planted ? -0.393 * side * stride : 0) +
        sit * 0.44 +
        (pose.footSlide?.[i] || 0) +
        (pose.rocker || 0) * 0.229,
    )
    leg.position.x = blend(leg.position.x, side * (hipX + sit * 0.071))
    leg.position.y = blend(
      leg.position.y,
      0.553 +
        sit * 0.064 +
        (planted
          ? 0.108 * swing - clamp(pose.offset.y, 0, 0.112) - side * hipX * pose.roll + pose.pitch * 0.115
          : Math.max(0, side * stride) * 0.19) +
        (pose.foot?.[i] || 0),
    )
    if (planted) plant(p, pose, i, dt)
    if (pose.rocker) {
      const k = pose.rocker
      leg.position.x += side * k * 0.354 * spring
    }
    const ear = p.ears[i],
      arm = p.arms[i]
    const hold = pose.hold || 0
    const anchor = v(side * (shoulderX - 0.1 * hold), shoulderY + 0.085 * hold, 0.207 + 0.073 * hold)
    const lift = side === p.which ? wave : 0
    let raised = pose.hand[i] + lift * 0.93
    if (g?.area === 'arm' && g.side === side && g.carry) raised = 0.34
    const flap = sin(t * 4 + phase + side * 0.06) * 0.02 + sin(t * 13 + phase) * joy * 0.073
    // Let the ear tip lag behind a head turn and settle after landings.
    const drag = clamp(p.neck.rotation.y - (p.lastTurn ?? p.neck.rotation.y), -dt * 4, dt * 4)
    const jiggle = clamp(p.velocity.y * 0.081 + p.wobble * 0.28, -0.47, 0.45)
    ear.rotation.z = blend(
      ear.rotation.z,
      side *
        ((pose.ear || 0) +
          (pose.ears?.[i] || 0) +
          flap -
          jiggle * (p.white ? 0.44 : 0.67) +
          (g?.area === 'ear' && g.side === side ? 0.245 : 0)),
    )
    ear.rotation.x = blend(
      ear.rotation.x,
      jiggle * 0.38 + idle * 0.028 + ((side * drag) / Math.max(0.001, dt)) * (p.white ? 0.048 : 0.086),
    )
    const spread = (pose.spread || 0) + raised * (0.29 + 0.285 * sin(12 * t + phase)) + drive * 0.49
    const old = arm.quaternion.clone()
    // Build a fresh target. Reading the last frame's Euler angles back
    // flips the wrist when the paw crosses a 90 degree pitch.
    arm.quaternion.setFromEuler(
      new T.Euler(
        -0.09 -
          side * stride * 0.77 -
          raised * 1.53 -
          drive * 0.62 -
          (pose.reach || 0) +
          clamp(p.velocity.y * 0.069, -0.37, 0.37),
        side * (raised * 0.193 - hold * 0.624),
        side * (0.024 + idle * 0.023 + spread),
        'YXZ',
      ),
    )
    const aim = pose.paws?.[i]
    const knee = sit * (1 - clamp(Math.abs(raised))) * (1 - (aim?.mix || 0))
    const size = p.config.arms
    // Place the rigid palm on its target. Only the web of skin between
    // the shoulder and wrist stretches, so the pad and collider stay round.
    const local = v(0.191 * side, -0.341, 0.037).multiplyScalar(size)
    const rest = local.clone().applyQuaternion(arm.quaternion)
    // Follow a single target through the action and its return, rather than
    // interpolating a moving pivot and a rotating palm independently.
    const goal = anchor.clone().addScaledVector(rest, 1 + (hold * 0.145 + raised * 0.062) / local.length())
    if (knee) goal.lerp(v(side * 0.602, 0.977, 0.631), knee)
    let mix = knee
    if (aim?.mix) {
      const target = v(aim.x, aim.y, aim.z)
      if (aim.face) {
        target.y += p.config.faceY
        target.z += p.depth(aim.x, aim.y)
        target.add(p.head.position).applyQuaternion(p.neck.quaternion).add(p.neck.position)
      }
      // Reserve clearance for the fabric and embroidered chest piece.
      if (p.wardrobe?.outfit && p.wardrobe.outfit !== 'none') {
        const front =
          smooth(0.721, 0.22, Math.abs(target.x)) *
          smooth(0.41, 0.65, target.y) *
          smooth(1.51, 1.21, target.y)
        target.z += front * Math.max(0, p.config.body[2] + 0.304 - target.z)
      }
      goal.lerp(target, aim.mix)
      mix += aim.mix
    }
    if (raised > 0 && !aim) {
      // Let the waving paw clear the shoulder instead of foreshortening
      // the entire gesture toward the camera.
      const amount = clamp(raised)
      goal.y += amount * (0.178 + 0.063 * sin(12 * t + phase))
      goal.x += side * 0.064 * amount
    }
    const socket = v(side * shoulderX, shoulderY, 0.145)
    const bind = new Q().setFromAxisAngle(tmp.set(0, 0, 1), side * bindAngle)
    if (mix) {
      const delta = goal.clone().sub(socket)
      const lift = smooth(0.37, 0.96, delta.y)
      const inward = smooth(0.12, 0.58, -side * delta.x)
      // Carry the upper arm forward when shielding the eyes or hugging.
      socket.z += mix * (0.24 * lift + 0.119 * inward)
      socket.y += mix * 0.12 * lift
      goal.sub(socket).clampLength(0, 1.045).add(socket)
      const dir = goal.clone().sub(socket)
      dir.x -= side * 0.16 * mix
      dir.y += 0.079 * mix - 0.489 * knee - 0.219 * inward * (1 - lift)
      if (sit > 0 && aim?.mix && !aim.face && aim.y < 1.05) dir.y -= 0.57 * sit * aim.mix
      const q = new Q()
        .setFromUnitVectors(local.clone().normalize().applyQuaternion(bind), dir.normalize())
        .multiply(bind)
      arm.quaternion.slerp(q, clamp(mix))
    }
    const prev = local.clone().applyQuaternion(old).add(arm.position)
    // Bound the return speed when switching from one routine to another.
    // Remove axial twist from the Euler pose. A forward wave should
    // carry the palm out with the sleeve, not wring it around the wrist.
    const axis = v(side, 0, 0),
      inverse = bind.clone().invert()
    const facing = axis.clone().applyQuaternion(inverse).applyQuaternion(arm.quaternion)
    const target = new Q().setFromUnitVectors(axis, facing).multiply(bind)
    arm.quaternion.copy(old).rotateTowards(target, Math.min(old.angleTo(target) * spring, dt * 9))
    const palm = prev.add(
      goal
        .sub(prev)
        .multiplyScalar(spring)
        .clampLength(0, dt * 3.9),
    )
    orientPalm(p, pose, i, side, old, aim, raised, knee, dt, other, palm)
    arm.position.copy(palm).sub(local.clone().applyQuaternion(arm.quaternion))
    const shoulder = p.shoulders[i]
    const line = palm.clone().sub(socket)
    const extension = smooth(0.39, 1.02, line.length())
    const forearm = p.forearms[i]
    const length = line.length()
    const control = socket.clone().addScaledVector(line, 0.34)
    control.x += side * (0.035 + 0.061 * extension)
    control.y -= 0.049 * extension
    control.z += 0.047 * extension
    // Carry the middle cross-section along the curve, independent of wrist
    // roll. Keep the final cap rigid so the pad normals stay on the surface.
    const distal = palm.clone().sub(control).normalize()
    const middle = new Q().setFromUnitVectors(axis, distal)
    const upper = new Q().setFromUnitVectors(axis, control.clone().sub(socket).normalize())
    shoulder.quaternion.identity().slerp(upper, 0.61 + 0.32 * extension)
    const deflection = shoulder.quaternion.angleTo(middle)
    if (deflection > 0.68) shoulder.quaternion.slerp(middle, 1 - 0.68 / deflection)
    shoulder.quaternion.multiply(bind)
    const pivot = v(side * 0.18, 0, 0)
      .applyQuaternion(inverse)
      .applyQuaternion(shoulder.quaternion)
    shoulder.position.copy(control).sub(pivot)
    shoulder.position.y = Math.min(1.098, shoulder.position.y)
    forearm.quaternion.copy(middle)
    const wristFrame = arm.quaternion.clone().multiply(inverse)
    // Bound bending at each blend to avoid the opposing rotations that
    // otherwise collapse cross-sections during sudden pose changes.
    const bend = middle.angleTo(wristFrame)
    if (bend > 0.47) forearm.quaternion.slerp(wristFrame, Math.min(0.46, (bend - 0.47) / bend))
    forearm.position.copy(control).lerp(palm, 0.398)
    forearm.position.z += 0.017 * extension
    const width = 1 + 0.114 * smooth(0.81, 1.89, bend) + 0.057 * extension
    forearm.scale.set(clamp(length / 0.538, 0.74, 1.47), width, width)
    p.uniforms.pawCenters.value[i].copy(palm)
    p.uniforms.footCenters.value[i].set(0, -0.235, 0.045).applyQuaternion(leg.quaternion).add(leg.position)
    connect(p.thighs[i], v(side * 0.338, 0.713, 0.045), leg.position)
  }
  p.lastTurn = p.neck.rotation.y
  const u = p.uniforms
  u.headCenter.value.copy(p.head.position).applyQuaternion(p.neck.quaternion).add(p.neck.position)
  u.blush.value += (joy - u.blush.value) * ease
  u.breeze.value.lerp(tmp.copy(p.velocity).multiplyScalar(-0.009).clampLength(0, 0.056), ease)
  if (g) {
    const contact = p.root.localToWorld(g.anchor.clone())
    u.grab.value.copy(contact)
    const offset = g.point.clone().sub(contact)
    if (!g.carry) {
      offset.multiplyScalar(0.55)
      if (g.area === 'head' || g.area === 'face')
        offset.add(v(0, 0, -0.073).applyQuaternion(p.root.quaternion))
    }
    offset.clampLength(0, g.area === 'collar' ? 0.29 : g.area === 'ear' ? 0.237 : 0.157)
    u.pull.value.lerp(offset, eased(22, dt))
  } else if (pose.pull) {
    u.grab.value.copy(p.root.localToWorld(v(0, -0.137, 0.704)))
    u.pull.value.set(0, pose.pull, 0)
  } else u.pull.value.multiplyScalar(Math.exp(-dt * 17))
}
