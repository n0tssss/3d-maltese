import { playtime, length } from './playtime'
import { v, smooth } from './shapes'
import { neutral } from './actor'
import { demo, duration as demoLength } from './demo'
import { unlock } from './sound'
import { soundtrack } from './storyCues'
import { birthday } from './birthday'
const { sin, abs } = Math
export const duration = { playtime: length, wave: 3.37, gold: 6.12, white: 6.12, party: 10, demo: demoLength }
export function actions(scene, camera, pets, time) {
  const buttons = [...document.querySelectorAll('[data-act]')]
  const celebrate = birthday(scene, pets, camera)
  let start = 0,
    previous = 0
  const api = {
    current: '',
    stop() {
      api.current = ''
      for (const b of buttons) b.classList.remove('active')
    },
  }
  api.play = (key) => {
    unlock()
    api.home()
    api.current = key
    buttons.find((b) => b.dataset.act === key)?.classList.add('active')
    previous = -0.01
    start = time()
    pets[0].emit('sound', { name: 'pop', gain: 0.14 })
  }
  api.startDemo = (id = 'demo') => {
    api.home()
    api.current = id
    previous = -0.01
    start = time()
  }
  api.step = () => {
    const key = api.current,
      t = time() - start,
      end = duration[key]
    if (key && t > end) {
      if (key === 'demo') api.home()
      else api.stop()
    }
    const poses = [neutral(), neutral()]
    let shot = null
    if (api.current !== 'party') celebrate(-1)
    if (!api.current) return { poses, shot }
    function at(x) {
      return previous < x && t >= x
    }
    for (let i = 0; i < 2; i++) {
      const p = poses[i],
        s = pets[i].s
      p.action = true
      if (key === 'wave') {
        const u = t - 0.31 * i,
          k = smooth(0.06, 0.55, u) * smooth(2.85, 2.36, u)
        p.hand[i] = k
        p.tilt = -s * k * 0.14
        p.turn = s * 0.08 * k
        p.offset.y = 0.17 * Math.max(0, sin((u - 0.17) * 6.4)) * k
        p.stretch = 0.028 * sin(u * 9) * k
        if (k > 0.5) {
          p.mouth = 'joy'
          p.eyes = sin(u * 3) > 0 ? 'laugh' : 'dot'
          p.blush = 0.62
        }
      } else if (key === 'gold' || key === 'white') {
        const lead = key === 'white' ? 1 : 0
        const first = i === lead
        const close = smooth(0.18, 1.65, t) * smooth(4.01, 2.82, t)
        const hug = smooth(3.21, 4.19, t) * smooth(end, 5.23, t)
        const steps =
          smooth(0.16, 0.52, t) * smooth(1.73, 1.24, t) + smooth(2.95, 3.52, t) * smooth(4.42, 4, t)
        const snuggle = sin((t - 1.5) * 6.6)
        p.offset.set(
          -s * (hug * 0.335 + (first ? 0.27 * close : 0)),
          first ? abs(sin(t * 8)) * steps * 0.14 : 0,
          first ? 0.65 * close + 0.19 * hug : 0,
        )
        p.roll = first ? sin(t * 8) * steps * 0.082 : 0
        p.yaw = -s * (first ? 0.055 * close : 0.42 * close)
        p.tilt = first ? 0.145 * snuggle * close + s * 0.18 * hug : s * 0.14 * (close + hug)
        p.turn = -s * hug * 0.124
        p.nod = first ? -0.055 * close + 0.045 * snuggle * close : 0
        p.hand[1 - i] = 0.5 * hug
        p.blush = close + hug
        if (first && close > 0.63) {
          p.eyes = snuggle > 0.47 ? 'pinch' : 'sleep'
          p.mouth = snuggle > 0.7 ? 'joy' : 'smile'
        }
        if (hug > 0.58) {
          p.eyes = 'laugh'
          p.mouth = first ? 'joy' : 'smile'
        }
        if (first)
          shot = {
            at: v(s * 1.2, 1.84, 0.73),
            height: Math.max(1.96, 2.16 / camera.aspect),
            weight: close,
            angle: 0.028,
          }
      }
    }
    if (key === 'playtime') shot = playtime(t, pets, poses, camera.aspect, at)
    if (key === 'party') shot = celebrate(t, at, poses)
    if (key === 'demo') shot = demo(t, at, poses, camera.aspect, celebrate)
    soundtrack(key, t, at, pets, poses)
    previous = t
    return {
      poses,
      shot,
      hideGift:
        key === 'playtime' ||
        key === 'party' ||
        (key === 'demo' && t >= 19.6 && t < 29.61) ||
        key === 'white' ||
        key === 'gold',
    }
  }
  return api
}
