import assert from 'node:assert/strict'
import {
  createActor,
  ensemble,
  movements,
  pairs,
  barks,
  effects,
  sampleRate,
  synthesize,
  validateMotion,
} from 'maltese-and-goldie'
import { singleCues, pairCues } from '../src/cues.js'
import { stories } from '../src/storyCues.js'
import { mouthEnvelope, synthesize as render } from '../src/audio.js'
import { jaw, barkDuration } from '../src/synthesis.js'
import { conversations } from '../src/conversations.js'
for (const lines of conversations) {
  let end = 0
  let previous
  for (const [start, speaker, id] of lines) {
    assert(start >= end && (speaker === 0 || speaker === 1))
    assert.notEqual(speaker, previous)
    previous = speaker
    end = start + barkDuration(id)
  }
}
const voices = Object.keys(barks)
const soundNames = [...voices, ...Object.keys(effects)]
for (const k of soundNames) {
  const a = synthesize(k)
  assert(a.length && a.every((x) => Number.isFinite(x) && Math.abs(x) < 1), k)
  assert(Math.abs(a[0]) < 0.002 && Math.abs(a.at(-1)) < 0.005, k + ' discontinuity')
  assert(a.reduce((v, x) => v + x * x, 0) > 0.3, k + ' silent')
  if (!voices.includes(k)) continue
  assert.notDeepEqual(a, synthesize(k, true))
  assert.deepEqual(a, synthesize(k))
  for (const white of [true, false]) {
    const variants = new Set()
    for (let i = 0; i < 4; i++) {
      const pcm = synthesize(k, white, i)
      assert.deepEqual(pcm, render(k, white, i), 'embedded sample differs from WAV ' + k)
      assert.deepEqual(pcm, synthesize(k, white, i + 4))
      assert(pcm.every((x) => Number.isFinite(x) && Math.abs(x) <= 1))
      assert(Math.abs(pcm[0]) < 0.002 && Math.abs(pcm.at(-1)) < 0.005)
      const energy = pcm.reduce((sum, v) => sum + v * v, 0)
      assert(energy > 1)
      variants.add(energy)
      const env = mouthEnvelope(pcm)
      for (const [t, d] of barks[k].notes) assert(env(t + 0.32 * d) > 0.018, 'quiet syllable ' + k + ' ' + i)
    }
    assert.equal(variants.size, 4)
  }
  for (const [t, d] of barks[k].notes) {
    assert(jaw(k, t + 0.4 * d)[0] > 0.35)
    assert(jaw(k, t + d + 0.002)[0] < 0.01)
  }
}
for (const [sheet, library] of [
  [singleCues, movements],
  [pairCues, pairs],
  [stories, null],
]) {
  if (library)
    assert.deepEqual(
      Object.keys(sheet).sort(),
      Object.keys(library)
        .filter((id) => id !== 'idle')
        .sort(),
    )
  for (const [key, list] of Object.entries(sheet)) {
    assert(list.length, key)
    for (const [t, name] of list) {
      assert(soundNames.includes(name), name)
      assert(t >= 0 && (!library || t < library[key][1]), key + ' ' + name + ' ' + t)
    }
  }
}
const a = createActor('white', { density: 0.001 }),
  b = createActor('gold', { density: 0.001 })
const cast = ensemble([a, b])
const heard = []
for (const p of [a, b]) p.on('sound', (e) => heard.push(e))
let time = 0
function run(n) {
  for (let i = 0; i < n; i++) cast.update(0.05, (time += 0.05))
}
a.play('clap', { speed: 2 })
run(35)
assert.equal(heard.length, 6)
assert(heard.every((e) => e.name === 'slap'))
heard.length = 0
a.play('wave')
run(7)
a.play('idle')
run(30)
assert.deepEqual(
  heard.map((e) => e.name),
  ['whoosh'],
)
heard.length = 0
cast.pair('highFive', a, b)
run(80)
assert.equal(heard.filter((e) => e.name === 'slap').length, 1)
assert.equal(heard.find((e) => e.name === 'woof').actor, b)
const singing = a.poseAt('smile', 'sing', 0.415)
assert(singing.open > 0.6)
assert.equal(a.poseAt('smile', 'sing', 1).open, 0)
const clip = {
  name: 'call',
  duration: 1,
  keyframes: [
    { time: 0, sound: 'hello' },
    { time: 0.7, sound: 'twinkle' },
  ],
}
assert.throws(() => validateMotion({ ...clip, keyframes: [{ time: 0, sound: 'constructor' }] }))
heard.length = 0
a.preview(clip, 0)
a.preview(clip, 0.05, true)
a.preview(clip, 0.8, true)
a.preview(clip, 0)
assert.deepEqual(
  heard.map((e) => e.name),
  ['hello', 'twinkle'],
)
a.preview(null)
heard.length = 0
a.play(await a.loadMotion(clip))
run(22)
assert.deepEqual(
  heard.map((e) => e.name),
  ['hello', 'twinkle'],
)
console.log(
  'Verified both voices, ' +
    soundNames.length +
    ' recorded calls and effects at ' +
    sampleRate +
    ' Hz, timing, interruption and keyed playback',
)
