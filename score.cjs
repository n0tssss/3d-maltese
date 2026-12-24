const fs = require('node:fs')
// Render the demo's little music box and puppy foley offline at a stable rate.
module.exports = async function score(file, newStory = false) {
  const rate = 48000,
    duration = 34
  const samples = new Float32Array(rate * duration),
    tau = 2 * Math.PI
  const hz = (n) => 440 * 2 ** ((n - 69) / 12)
  function note(t, midi, level = 0.112, duration = 1.44) {
    const f = hz(midi),
      start = Math.round(t * rate)
    for (let i = 0; i < rate * duration && start + i < samples.length; i++) {
      const s = i / rate,
        angle = tau * f * s,
        fade = Math.exp((-6.7 * s) / duration) * Math.min(1, s / 0.008)
      samples[start + i] +=
        fade * level * (Math.sin(angle) + 0.215 * Math.sin(2.003 * angle) + 0.054 * Math.sin(4.1 * angle))
    }
  }
  const { stories } = await import('./src/storyCues.js')
  const { synthesize, barks, sampleRate } = await import('./src/audio.js')
  const takes = new Map()
  for (const [time, name, level, side = 0, speed = 1] of stories[newStory ? 'playtime' : 'demo']) {
    const id = name + side,
      take = takes.get(id) ?? 0
    const pcm = synthesize(name, !!side, take)
    takes.set(id, (take + 1) % 4)
    const call = Object.hasOwn(barks, name)
    const offset = Math.round(rate * time)
    const step = (sampleRate / rate) * speed * (call ? 1 : side ? 1.073 : 0.972)
    for (let i = 0; i * step < pcm.length; i++) {
      const n = Math.floor(i * step)
      const value = pcm[n] + ((pcm[n + 1] || 0) - pcm[n]) * (i * step - n)
      samples[offset + i] += value * (level ?? (call ? 0.326 : 0.174))
    }
  }
  if (newStory) {
    const motif = [72, 76, 79, 83, 81, 76, 74, 67, 71, 74, 79, 76, 74, 71, 69, 67]
    for (let i = 0; i < 68; i++) {
      const t = 0.12 + i * 0.38
      if (i % 4 === 0) note(t, [48, 45, 41, 43][(i >> 2) % 4], 0.092, 2.04)
      if (t > 9.15 && t < 13.18) {
        if (i % 3 === 0) note(t, 67 - (i % 5), 0.052, 1.65)
        continue
      }
      note(t, motif[i % 16] + (i >= 46 ? 5 : 0), i % 3 ? 0.073 : 0.093, 1.41)
      if (i % 4 === 2) note(t + 0.19, motif[i % 16] + 12, 0.034, 0.76)
    }
    for (let j = 0; j < 4; j++) note(25.63 + 0.121 * j, [53, 60, 65, 72][j], 0.085, 1.115)
  } else {
    const tune = [76, 79, 83, 81, 79, 74, 76, 72, 74, 79, 76, 71, 69, 72, 76, 79]
    for (let i = 0; i < 45; i++) {
      const t = 0.24 + i * 0.434
      const chord = [
        [48, 55, 64],
        [45, 52, 60],
        [41, 48, 57],
        [43, 50, 59],
      ][(i >> 2) % 4]
      note(t, chord[[0, 2, 1, 2][i % 4]], 0.082, 1.74)
      if (i % 2 === 0 || i % 7 === 1) note(t, tune[(i + Math.floor(i / 4)) % 16], 0.048)
    }
    const melody = [
      0,
      0,
      2,
      0,
      5,
      4,
      null,
      0,
      0,
      2,
      0,
      7,
      5,
      null,
      0,
      0,
      12,
      9,
      5,
      4,
      2,
      null,
      10,
      10,
      9,
      5,
      7,
      5,
    ]
    const beats = [
      0, 0.61, 1, 2, 3, 4, 5, 6, 6.61, 7, 8, 9, 10, 11, 12, 12.61, 13, 14, 15, 16, 17, 17.9, 18, 18.61, 19,
      20, 21, 22,
    ]
    melody.forEach((n, i) => {
      if (n != null) note(20.08 + beats[i] * 0.296, n + 72, 0.138)
    })
    for (let i = 0; i < 8; i++) note(20.36 + 0.888 * i, [48, 55, 55, 48, 48, 53, 55, 48][i], 0.094, 2.39)
    for (let i = 0; i < 14; i++) note(26.69 + i * 0.07, [84, 88, 91, 95][i % 4], 0.038, 1.22)
    ;[60, 64, 67, 72, 76, 79, 84].forEach((n, i) => note(29.82 + i * 0.4, n, 0.102, 1.61))
  }
  const buf = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] + 0.161 * (samples[i - 6389] || 0) + 0.096 * (samples[i - 14747] || 0)
    buf.writeInt16LE(Math.round(32767 * Math.tanh(x * 1.6)), 2 * i)
  }
  fs.writeFileSync(file, buf)
}
