import { v, clamp, smooth } from './shapes'
import { hipX } from './skin'

const { PI, sin, cos } = Math

// A cycle starts at the transfer of weight, not at the top of a stride.
// Both feet have a short period on the floor before the next heel lifts.
export function gait(p, time, cadence, length, weight = 1) {
  const phase = time * cadence
  const shift = sin(phase)
  p.stepPhase = phase
  p.stepWeight = weight
  p.stride = length * cos(phase) * weight
  p.roll = 0.047 * shift * weight
  p.offset.x -= 0.056 * shift * weight
  p.offset.y += weight * (0.055 + 0.17 * Math.abs(length)) * 0.5 * (1 - cos(2 * phase))
  p.tilt -= 0.028 * sin(phase - 0.45) * weight
  p.nod += 0.034 * sin(2 * phase - 0.44) * weight
  p.ear = 0.052 * sin(2 * phase - 1.1) * weight
  p.turn += 0.033 * sin(phase + 0.4) * weight
}

// Stance targets are kept in the actor parent's frame. The landing point
// leads the moving hip, including its angular velocity during a turn.
export function plant(p, pose, i, dt) {
  const { root, legs, config } = p
  const leg = legs[i],
    side = i ? 1 : -1
  const foot = (p.steps ??= [null, null])
  const k = clamp(pose.stepWeight ?? 1)
  const phase = pose.stepPhase
  const center = v(side * hipX, -1.46 + 0.553, 0.084)
  const neutral = center.clone().multiply(root.scale).applyQuaternion(root.quaternion).add(root.position)
  neutral.y = 0
  let state = foot[i]
  if (!state || Math.abs(phase - state.phase) > Math.PI) {
    state = foot[i] = { anchor: neutral.clone(), last: neutral.clone(), velocity: v(), phase }
  }
  const speed = Math.abs(phase - state.phase) / Math.max(dt, 0.001)
  const u = (((phase / PI + i + 1) % 2) + 2) % 2
  const swing = smooth(0.035, 0.965, u)
  const arch = u < 1 ? Math.sin(PI * swing) : 0
  const velocity = neutral
    .clone()
    .sub(state.last)
    .multiplyScalar(1 / Math.max(dt, 0.001))
  state.velocity.lerp(velocity, 1 - Math.exp(-dt * 19))
  state.last.copy(neutral)
  state.phase = phase
  const reach = neutral.clone().addScaledVector(state.velocity, clamp(1.48 / Math.max(1, speed), 0.05, 0.17))
  if (u < 1) {
    // Increase convergence near touch-down, then retain the planted location.
    const a = 1 - smooth(0.03, 0.93, u)
    const b = 1 - smooth(0.03, 0.93, u - (speed * dt) / PI)
    state.anchor.lerp(reach, b > 1e-6 ? clamp(1 - a / b) : 0)
  }
  const lead = state.anchor.clone().sub(neutral).applyQuaternion(root.quaternion.clone().invert())
  // Short legs cannot take a full human stride. Allow a little slip at
  // extreme speed, but never pull a hip through the trunk.
  const lateral = clamp(lead.x, -0.174, 0.174)
  const advance = clamp(lead.z, -0.321, 0.321)
  const lift = pose.lift ?? 0.132
  const target = v(side * hipX + lateral, 0.553, 0.084 + advance)
  const q = root.quaternion
  const normal = v(0, 1, 0).applyQuaternion(q.clone().invert()).multiply(root.scale)
  const sole = v(0, -0.523, 0.066).multiplyScalar(config.feet).applyQuaternion(leg.quaternion)
  const height = target.clone().add(sole)
  height.y -= 1.46
  target.y += (0.021 + lift * arch - root.position.y - height.dot(normal)) / Math.max(0.5, normal.y)
  target.y = clamp(target.y, 0.33, 0.795)
  leg.position.lerp(target, k)
}

// Continuous take-off and recovery. The leg tuck belongs to the air phase,
// while body compression always moves the centre of mass down.
export function jump(p, time, period, h, count = 1) {
  const cycle = Math.floor(time / period)
  if (cycle >= count || cycle < 0) return
  const f = time / period - cycle
  const u = clamp((f - 0.16) / 0.66)
  const lift = 4 * u * (1 - u)
  const pre = smooth(0, 0.09, f) * smooth(0.18, 0.09, f)
  const land = smooth(0.764, 0.872, f) * smooth(1, 0.872, f)
  const compress = pre * 0.079 + land * 0.092
  const tuck = smooth(0.09, 0.47, u) * smooth(0.93, 0.47, u)
  p.stretch = -compress + 0.036 * sin(2 * PI * u) * lift
  p.offset.y = h * lift + 1.37 * p.stretch
  p.foot = [0.102 * tuck, 0.12 * tuck]
  p.spread = 0.78 * sin(PI * u) + 0.08 * tuck
  p.nod = 1.22 * compress - 0.092 * sin(2 * PI * u) * lift
  p.ear = -0.185 * sin(2 * PI * u) * lift + 0.8 * land * 0.19
  p.tailLift = 0.19 * tuck
  p.air = lift
}
