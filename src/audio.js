import { bank } from './bank.js'
import { sampleRate, barks, barkDuration, renderEffect } from './synthesis.js'
export { sampleRate, barks, effectLabels, effects } from './synthesis.js'

// Each character has a pool of short calls. A variant selects a sequence
// of clips and phrasing, reproducible in the SDK and offline WAV export.
const voices = {
  white: {
    pitch: 0.993,
    short: ['pip', 'peep', 'peep', 'pip'],
    breath: ['puff', 'boof', 'zip', 'pup'],
    ruff: ['yap', 'zip', 'yip', 'pip'],
  },
  gold: {
    pitch: 0.804,
    short: ['peep', 'pip', 'peep', 'pip'],
    breath: ['boof', 'bop', 'woof', 'ruff'],
    ruff: ['ruff', 'yip', 'bop', 'yap'],
  },
}
const samples = new Map()
// Snapshot the moving RMS at 100 Hz. The onset and release in the motion
// score still control articulation, but a quiet tail can relax the mouth.
export function mouthEnvelope(data) {
  const hop = sampleRate / 100
  const levels = new Float32Array(Math.ceil(data.length / hop))
  for (let i = 0; i < levels.length; i++) {
    const from = Math.max(0, i * hop - 2 * hop),
      to = Math.min(data.length, i * hop + 2 * hop)
    let power = 0
    for (let j = from; j < to; j++) power += data[j] * data[j]
    levels[i] = Math.min(1, Math.sqrt(power / (to - from)) / 0.13)
  }
  return (time) => levels[Math.floor(time * 100)] ?? 0
}
function pcm(key) {
  if (!samples.has(key)) {
    const raw = atob(bank[key])
    const floats = new Float32Array(raw.length / 2)
    for (let i = 0; i < floats.length; i++) {
      const value = raw.charCodeAt(2 * i) + 256 * raw.charCodeAt(2 * i + 1)
      floats[i] = (value >= 32768 ? value - 65536 : value) / 32768
    }
    samples.set(key, floats)
  }
  return samples.get(key)
}
function layer(data, key, at, duration, speed, volume, skip = 0, fade = 0.046, attack = 0.004, bend = 0) {
  const sound = pcm(key)
  const start = Math.round(at * sampleRate)
  const n = Math.min(
    data.length - start,
    Math.round(duration * sampleRate),
    Math.floor((sound.length - 1 - skip * sampleRate) / speed),
  )
  for (let i = 0; i < n; i++) {
    // A smooth rise or fall across the syllable, with the same two endpoints.
    const pos = skip * sampleRate + i * speed * (1 - bend * (1 - i / n)),
      j = Math.floor(pos)
    const value = sound[j] + (sound[j + 1] - sound[j]) * (pos - j)
    const edge = Math.min(1, i / (sampleRate * attack), (n - 1 - i) / (sampleRate * fade))
    data[start + i] += value * volume * edge * edge * (3 - 2 * edge)
  }
}
function voiceNote(output, note, white, take, index, id) {
  const [at, d, pitch, style] = note,
    group = voices[white ? 'white' : 'gold']
  const inflection = [1, 1.034, 0.964, 1.015][take]
  if (style === 'whine' || style === 'howl') {
    const long = style === 'howl'
    const skip = index ? 0.163 : [0, 0.052, 0.018, 0.107][take]
    const speed = long
      ? 0.87 * (white ? 1 : 0.928) * inflection
      : (white ? 1.061 : 0.898) * inflection * (1 + 0.51 * (pitch - 1))
    layer(output, 'whine', at, d, speed, 0.88, skip, 0.095, 0.021, id === 'ask' ? 0.115 : -0.046)
    if (long && take === 2) layer(output, 'howl', at, d, speed, 0.18, 0, 0.17, 0.096)
    return
  }
  if (id === 'hushed') {
    layer(
      output,
      'whine',
      at,
      d,
      (white ? 1.1 : 0.88) * inflection,
      0.606,
      [0.034, 0.173, 0.106, 0.01][take],
      0.106,
      0.028,
      -0.12,
    )
    layer(output, take % 2 ? 'pant' : 'huff', at + 0.047, d - 0.047, 1, 0.29)
    return
  }
  if (style === 'ruff') {
    const key = group.ruff[(take + index) % 4]
    layer(output, key, at, d, pitch * inflection, 0.9, 0, 0.057, 0.019, -0.084)
    return
  }
  // Keep the rounded, voiced part of a puppy bark in front. Blend in a
  // quieter, breathier onset from a different take for each little dog.
  const first = group.short[take]
  const key = index === 1 ? (first === 'pip' ? 'peep' : 'pip') : first
  const speed = group.pitch * (1 + 0.56 * (pitch - 1)) * inflection
  const soft = style === 'soft'
  const gain = (soft ? 0.58 : 1) * [1, 0.88, 0.76][index]
  const bend = id === 'ask' ? 0.162 : id === 'hello' && !index ? 0.094 : -0.15
  layer(output, key, at, d, speed, gain * (white ? 0.806 : 0.756), 0, 0.066, soft ? 0.043 : 0.027, bend)
  const breath = group.breath[(take + index) % 4]
  layer(
    output,
    breath,
    at,
    d,
    speed * (white ? 1.04 : 1.48),
    gain * (white ? 0.24 : 0.42),
    0,
    0.08,
    0.016,
    bend,
  )
}
// Soften the close-mic attack, keeping a little of the original breath.
function soften(data, white) {
  const k = 1 - Math.exp((-2 * Math.PI * (white ? 2370 : 1990)) / sampleRate)
  let a = 0,
    b = 0
  for (let i = 0; i < data.length; i++) {
    const x = data[i]
    a += k * (x - a)
    b += k * (a - b)
    data[i] = 1.19 * b + 0.09 * x
  }
  // A short, quiet room reflection, faded before the end of the cue.
  for (let i = data.length - 1; i >= 1863; i--) {
    const fade = Math.min(1, (data.length - 1 - i) / (0.032 * sampleRate))
    data[i] += fade * ((i >= 3011 ? 0.068 * data[i - 3011] : 0) + 0.043 * data[i - 1863])
  }
  return data
}
export function synthesize(id, white = false, variant = 0) {
  const take = (variant >>> 0) % 4
  if (id === 'sniff') {
    const data = new Float32Array(Math.round(0.224 * sampleRate))
    layer(data, 'sniff', 0, 0.224, (white ? 1.18 : 1.05) * [1, 0.97, 1.06, 1.03][take], 0.84, 0, 0.06, 0.021)
    return data
  }
  if (!Object.hasOwn(barks, id)) return renderEffect(id, white)
  const data = new Float32Array(Math.ceil(barkDuration(id) * sampleRate))
  barks[id].notes.forEach((note, i) => voiceNote(data, note, white, take, i, id))
  if (id === 'protest') layer(data, 'pff', 0.185, 0.153, white ? 1.25 : 1.04, 0.514, 0.015, 0.049, 0.016)
  if (id === 'excited') layer(data, 'pant', 0.327, 0.084, white ? 1.14 : 1, 0.28, 0.028, 0.023, 0.016)
  return soften(data, white)
}
