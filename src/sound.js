import { synthesize, sampleRate, barks, mouthEnvelope } from './audio'
let context, master
const buffers = new Map()
export let enabled = true
export function unlock() {
  if (!context && globalThis.AudioContext) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = Number(enabled)
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -8
    limiter.knee.value = 5
    limiter.ratio.value = 6
    master.connect(limiter).connect(context.destination)
  }
  if (context?.state === 'suspended') context.resume().catch(() => {})
  return context
}
export function mute(value) {
  enabled = !value
  if (master) master.gain.setTargetAtTime(+enabled, context.currentTime, 0.008)
}
export function createMix() {
  let vocals, foley, bus
  // Use all four variants before refilling, including at cycle boundaries.
  const takes = new Map()
  function nextTake(id) {
    let state = takes.get(id)
    if (!state) {
      state = { last: null, queue: [] }
      takes.set(id, state)
    }
    if (!state.queue.length) {
      const pool = [0, 1, 2, 3]
      if (state.last === null) state.queue.push(pool.shift())
      while (pool.length) state.queue.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
      if (state.queue[0] === state.last) state.queue.push(state.queue.shift())
    }
    state.last = state.queue.shift()
    return state.last
  }
  function prepare() {
    if (!context || bus) return
    bus = context.createGain()
    vocals = context.createGain()
    foley = context.createGain()
    vocals.connect(bus)
    foley.connect(bus)
    bus.connect(master)
  }
  return {
    play(key, volume, rate, white) {
      prepare()
      const call = Object.hasOwn(barks, key)
      const id = key + (white ? 'W' : 'G')
      const take = (call || key === 'sniff') && context && enabled && volume !== 0 ? nextTake(id) : 0
      return play(key, volume, rate, white, call ? vocals : foley, take)
    },
    levels(voice, effect) {
      unlock()
      prepare()
      if (!bus) return
      for (const [node, value] of [
        [vocals, voice],
        [foley, effect],
      ])
        node.gain.setTargetAtTime(Math.max(0, Math.min(1, value)), context.currentTime, 0.012)
    },
    capture() {
      unlock()
      prepare()
      if (!bus || !context.createMediaStreamDestination) return null
      const dest = context.createMediaStreamDestination()
      bus.connect(dest)
      return {
        stream: dest.stream,
        dispose() {
          bus.disconnect(dest)
          for (const track of dest.stream.getTracks()) track.stop()
        },
      }
    },
    dispose() {
      bus?.disconnect()
    },
  }
}
function play(key, volume, rate = 1, white = false, destination, take) {
  if (!context || !enabled || context.state === 'closed' || volume === 0) return
  const cacheKey = key + (white ? 'W' : 'G') + take
  let clip = buffers.get(cacheKey)
  if (!clip) {
    const data = synthesize(key, white, take)
    const buffer = context.createBuffer(1, data.length, sampleRate)
    buffer.copyToChannel(data, 0)
    clip = { buffer, level: Object.hasOwn(barks, key) ? mouthEnvelope(data) : null }
    buffers.set(cacheKey, clip)
  }
  const node = context.createBufferSource(),
    amp = context.createGain()
  node.buffer = clip.buffer
  node.playbackRate.value = rate
  amp.gain.value = volume ?? (Object.hasOwn(barks, key) ? 0.327 : 0.168)
  node.connect(amp).connect(destination)
  const start = context.currentTime
  node.start(start)
  return {
    level: clip.level,
    get elapsed() {
      return (context.currentTime - start) * rate
    },
    stop() {
      const now = context.currentTime
      amp.gain.setTargetAtTime(0, now, 0.004)
      node.stop(now + 0.025)
    },
  }
}
export function chime(note, vol = 0.066) {
  if (!context || !enabled) return
  const h = 440 * 2 ** ((note - 69) / 12)
  for (const n of [1, 2, 3.005]) {
    const start = context.currentTime,
      duration = 0.96 / n
    const amp = context.createGain(),
      osc = context.createOscillator()
    osc.frequency.value = h * n
    amp.gain.setValueAtTime(0.0001, start)
    amp.gain.linearRampToValueAtTime(vol / (n * n), start + 0.012)
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(amp).connect(master)
    osc.start(start)
    osc.stop(start + duration + 0.004)
  }
}
