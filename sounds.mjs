import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { barks, effects, effectLabels, sampleRate, synthesize } from './src/audio.js'
import { conversations } from './src/conversations.js'
import { barkDuration } from './src/synthesis.js'

// The same mono PCM as the browser before playback gain and pitch changes.
const root = process.argv[2] || 'sounds'
function wave(samples) {
  const file = Buffer.alloc(44 + samples.length * 2)
  file.write('RIFF', 0)
  file.writeUInt32LE(file.length - 8, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(sampleRate, 24)
  file.writeUInt32LE(sampleRate * 2, 28)
  file.writeUInt16LE(2, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36)
  file.writeUInt32LE(file.length - 44, 40)
  samples.forEach((x, i) => file.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, x))), 44 + i * 2))
  return file
}
for (const folder of ['小白', '小金毛', '动作']) {
  const dir = join(root, folder)
  await mkdir(dir, { recursive: true })
  const fx = folder === '动作'
  for (const id of Object.keys(fx ? effects : barks)) {
    const name = fx ? effectLabels[id] : barks[id].label
    for (let take = 0; take < (fx ? 1 : 4); take++) {
      const file = id + '-' + name + (take ? '-' + (take + 1) : '') + '.wav'
      await writeFile(join(dir, file), wave(synthesize(id, folder === '小白', take)))
    }
  }
}
await copyFile(new URL('./src/recordings/README.md', import.meta.url), join(root, '录音来源.md'))
const [lastTime, , lastCall] = conversations[0].at(-1)
const duet = new Float32Array(Math.ceil((lastTime + barkDuration(lastCall) + 0.47) * sampleRate))
for (const [time, who, id] of conversations[0]) {
  duet.set(synthesize(id, who === 1), Math.round((0.12 + time) * sampleRate))
}
await writeFile(join(root, '听它们聊天.wav'), wave(duet.map((x) => 1.39 * x)))
const chat = new Float32Array(8 * sampleRate)
for (const [time, id, white, take = 0] of [
  [0.17, 'woof', true],
  [0.79, 'hello', false],
  [1.69, 'ask', true],
  [2.48, 'hushed', false],
  [3.05, 'cuddle', false],
  [4.18, 'excited', true],
  [5.32, 'howl', false],
  [6.46, 'woof', false, 1],
  [7.11, 'hello', true, 1],
]) {
  chat.set(synthesize(id, white, take), Math.round(time * sampleRate))
}
await writeFile(join(root, '两只小狗叫声试听.wav'), wave(chat.map((x) => 1.39 * x)))
const preview = new Float32Array(8 * sampleRate)
for (const [time, id, white] of [
  [0.1, 'hello', true],
  [0.88, 'woof'],
  [1.46, 'ask', true],
  [2.24, 'excited'],
  [3.14, 'cuddle', true],
  [4.07, 'howl'],
  [5.06, 'step'],
  [5.32, 'step'],
  [5.65, 'spring'],
  [6.09, 'bounce'],
  [6.49, 'slap'],
  [6.62, 'shine'],
  [7.16, 'hello', true],
  [7.5, 'woof'],
]) {
  const a = synthesize(id, !!white)
  for (let j = 0; j < a.length; j++)
    preview[Math.round(time * sampleRate) + j] += a[j] * (Object.hasOwn(barks, id) ? 0.65 : 0.4)
}
await writeFile(join(root, '叫声与动作试听.wav'), wave(preview))
console.log(
  'WAV',
  root,
  Object.keys(barks).length * 8,
  'call variations,',
  Object.keys(effects).length,
  'effects',
)
