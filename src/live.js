import { unlock } from './sound'
import { clamp } from './shapes'
// Users opt in through an explicit action. The input is never routed to speakers.
export async function listen(p, stream) {
  const ctx = unlock()
  if (!ctx) throw Error('Web Audio 不可用')
  const owned = !stream
  stream ??= await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 1024
  const input = ctx.createMediaStreamSource(stream)
  input.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  let active = true,
    amount = 0
  function stop() {
    if (!active) return
    active = false
    input.disconnect()
    analyser.disconnect()
    if (owned) stream.getTracks().forEach((t) => t.stop())
    p.setMouth(null)
    p.emit('micend')
  }
  stream.getAudioTracks()[0]?.addEventListener('ended', stop, { once: true })
  p.emit('micstart')
  return {
    stop,
    step(dt) {
      if (!active) return
      analyser.getFloatTimeDomainData(samples)
      let power = 0,
        bright = 0
      for (let i = 1; i < samples.length; i++) {
        power += samples[i] ** 2
        bright += (samples[i] - samples[i - 1]) ** 2
      }
      const rms = Math.sqrt(power / samples.length)
      const target = clamp((rms - 0.006) * 9) ** 0.71
      amount += (target - amount) * (1 - Math.exp(-dt * (target > amount ? 39 : 19)))
      p.setMouth(amount, clamp(1.19 - 5 * Math.sqrt(bright / (power + 0.00001))))
      p.emit('volume', { rms, open: amount })
    },
  }
}
