import { duo } from './pairs'
import { v, smooth } from './shapes'
export const length = 27
export function playtime(t, pets, poses, aspect, at) {
  const [gold, white] = pets
  const window = (start, end, fade = 0.52) => smooth(start, start + fade, t) * smooth(end, end - fade, t)
  function pair(id, lead, u) {
    const duet = duo(id, lead, lead === gold ? white : gold, u)
    for (let i = 0; i < 2; i++) poses[i] = duet.get(pets[i])
  }
  if (t < 3.6) {
    poses[0] = gold.poseAt('happy', 'jumpTurn', t)
    poses[1] = white.poseAt('smile', 'chinPaws', t)
    poses[1].turn = -0.259
  } else if (t < 11.99) pair('request', white, t - 3.6)
  else if (t < 18.79) pair('comfort', gold, t - 11.99)
  else if (t < 23.1) {
    poses[1] = white.poseAt('smile', 'rocker', (t - 18.79) * 1.034)
    poses[0] = gold.poseAt('laugh', 'clap', (t - 18.79) * 0.808)
    poses[0].turn = 0.331
  } else pair('highFive', white, t - 23.1)
  const left = window(3.64, 6.15),
    right = window(6.08, 11.41, 0.78),
    close = window(8.96, 11.13, 0.65),
    pat = window(12.61, 18.42, 0.93),
    ride = window(19.12, 22.67, 0.75)
  const h =
    6.76 -
    2.63 * left -
    2.986 * right -
    0.573 * close -
    1.37 * pat -
    2.42 * ride -
    1.31 * window(23.72, 26.59)
  return {
    at: v(-1.375 * left + 1.451 * right + 1.32 * ride, 1.534 + 0.21 * (ride + left) + 0.298 * close, 0.124),
    height: Math.max(h, h / aspect),
    weight: 1,
    angle: 0.147 + 0.056 * pat,
    yaw: -0.185 * left + 0.127 * right + 0.413 * ride,
  }
}
