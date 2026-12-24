import { v, smooth } from './shapes'
import { expressions } from './characters'
import { perform } from './actor'
export const duration = 34

// The cast, timing and barks can be changed without rebuilding a single mesh.
export function demo(t, at, poses, aspect, party) {
  const [gold, white] = poses
  const span = (a, b, s = 0.51) => smooth(a, a + s, t) * smooth(b, b - s, t)
  const glance = (p, state) => Object.assign(p, expressions[state])
  let x = 0,
    y = 1.48,
    h = 4.88,
    yaw = 0
  gold.action = white.action = true
  glance(white, 'happy')
  if (t < 7) {
    perform(white, 'present', t, 1)
    white.turn = -0.22
    gold.turn = -white.turn
    gold.tilt = 0.124 * span(1, 5)
    const f = span(0.1, 6.71, 1.1)
    x = 1.317 * f
    y -= 0.164 * f
    h -= 0.737 * f
    yaw = 0.12 * f
    if (t > 1.18 && t < 4.97) {
      glance(white, 'sparkle')
      white.mouth = 'smile'
    }
    if (t > 5.31) glance(gold, 'surprise')
  } else if (t < 13) {
    const u = t - 7,
      k = span(7, 12.98, 1.17)
    x = -1.43 * k
    h -= 1.91 * k
    y += 0.215 * k
    yaw = -0.12 * k
    if (u < 2.45) {
      glance(gold, 'puzzled')
    } else {
      glance(gold, 'laugh')
      perform(gold, 'hop', u - 2.46, -1)
    }
    if (u > 4.52) {
      glance(white, 'wink')
      glance(gold, 'happy')
    }
  } else if (t < 19.6) {
    const u = t - 13,
      f = span(13, 19.61, 0.91)
    perform(white, 'sit', u, 1)
    white.sit *= f
    white.offset.multiplyScalar(f)
    glance(white, u < 2 ? 'puzzled' : u < 4 ? 'sparkle' : 'laugh')
    perform(gold, 'bow', u, -1)
    if (u > 2.2) glance(gold, 'happy')
    x = 1.412 * f
    h -= 1.506 * f
    y -= 0.259 * f
    if (u > 2 && u < 5) white.mouth = 'smile'
  } else if (t < 29.61) {
    return party(t - 19.6, (s) => at(s + 19.6), poses)
  } else {
    const k = span(29.6, 34, 0.74)
    for (const [i, p] of poses.entries()) {
      glance(p, 'laugh')
      p.offset.x = (i ? -1 : 1) * 0.45 * k
      p.offset.z = i ? 0.255 * k : 0
      p.tilt = (i ? 1 : -1) * 0.168 * k
      perform(p, 'wave', t - 29.82 - 0.38 * i, i ? 1 : -1)
    }
    h -= k * 0.93
  }
  return {
    at: v(x, y, 0),
    height: Math.max(h, (h * (1.08 + 0.27 * smooth(3.38, 4.88, h))) / aspect),
    weight: 1,
    angle: 0.184,
    yaw,
  }
}
