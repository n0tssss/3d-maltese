import { singleCues, pairCues } from './cues.js'
import { barks, jaw, barkDuration } from './synthesis.js'
// Share the cut and cue points between interactive playback and offline renders.
// Side 0 is gold here. Some routines are led by white and swap both parts.
const segment = (list, offset, swap = 0, speed = 1) =>
  list.map(([t, id, g, side = 0, rate]) => [offset + t / speed, id, g, side ^ swap, rate])
const party = [
  [6.39, 'sigh', 0.21, 1],
  [6.98, 'pop', 0.25, 1, 1.2],
  [7.35, 'hello', 0.233],
  [8.12, 'shine'],
]
export const stories = {
  wave: [
    [0.44, 'woof'],
    [1.01, 'hello', 0.296, 1],
  ],
  party,
  gold: [
    [0.65, 'hushed'],
    [1.9, 'press'],
    [2.61, 'fabric'],
    [4.13, 'press'],
  ],
  white: [
    [0.65, 'hushed', 0.27, 1],
    [1.9, 'press'],
    [2.61, 'fabric'],
    [4.13, 'press'],
  ],
  playtime: [
    ...singleCues.jumpTurn,
    ...segment(singleCues.chinPaws, 0, 1),
    ...segment(pairCues.request, 3.6, 1),
    ...segment(pairCues.comfort, 11.99),
    ...segment(singleCues.rocker, 18.79, 1, 1.034),
    ...segment(singleCues.clap, 18.79, 0, 0.808),
    ...segment(pairCues.highFive, 23.1, 1),
  ],
  demo: [
    ...segment(singleCues.present, 0, 1),
    [1.35, 'hello', 0.247, 1],
    [2.67, 'ask', 0.255, 1],
    [4.21, 'woof', 0.27, 1],
    [5.58, 'pop'],
    [7.21, 'ask'],
    [8.53, 'hushed'],
    ...segment(singleCues.hop, 9.46),
    [10.46, 'excited'],
    [13.536, 'bounce', 0.157, 1],
    [15.19, 'cuddle', 0.268, 1],
    [16.81, 'hello', 0.258, 1],
    [17.62, 'woof', 0.24, 1],
    ...segment(party, 19.6),
    [30.37, 'hello'],
    [31.09, 'excited', 0.266, 1],
    [32.3, 'shine'],
  ],
}
export function soundtrack(key, t, at, pets, poses) {
  const list = stories[key]
  if (!list) return
  for (const [time, name, gain, side = 0, rate = 1] of list) {
    if (at(time)) pets[side].emit('sound', { name, gain, rate, time, scripted: true })
    if (!Object.hasOwn(barks, name)) continue
    const local = (t - time) * rate
    if (local < 0 || local > barkDuration(name) + 0.044) continue
    const p = poses[side]
    ;[p.open, p.round] = jaw(name, local)
    p.mouth = 'smile'
    p.nod += 0.055 * p.open
  }
}
