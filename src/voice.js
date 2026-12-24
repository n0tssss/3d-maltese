import { barks, barkDuration, jaw, effects } from './synthesis'
import { createMix, unlock } from './sound'

// One independent voice per character. Automatic cues never interrupt a
// deliberate bark. Finished or interrupted calls restore the expression.
export function voicePlayer(notify = () => {}) {
  const calls = new Map(),
    sounds = new Map()
  const mix = createMix()
  let muted = false
  function caption() {
    notify(
      [...calls.values()]
        .filter((c) => c.manual)
        .map((c) => c.actor.config.name + '　' + barks[c.id].text)
        .join('　'),
    )
  }
  function end(actor, status = 'interrupted') {
    const c = calls.get(actor)
    if (!c) return
    calls.delete(actor)
    if (status === 'interrupted') c.source?.stop()
    actor.setMouth(null)
    if (c.manual) {
      caption()
      actor.emit('barkend', { name: c.id, status })
      actor.emit('speechend', { status })
      c.resolve(status)
    }
  }
  function clear(actor) {
    for (const s of sounds.get(actor) || []) s.stop()
    sounds.delete(actor)
  }
  function stop() {
    for (const actor of [...calls.keys()]) end(actor)
    for (const actor of sounds.keys()) clear(actor)
  }
  function bark(actor, id = 'woof', manual = true, gain = 0.326, rate = 1) {
    if (!Object.hasOwn(barks, id)) throw Error('Unknown bark ' + id)
    if (!manual && (calls.get(actor)?.manual || (actor.voice && !calls.has(actor)))) return
    if (manual) unlock()
    end(actor)
    const source = muted ? null : mix.play(id, gain, rate, actor.white)
    const c = { actor, id, manual, source, t: 0, rate }
    calls.set(actor, c)
    actor.setMouth(0)
    if (manual) {
      const result = new Promise((resolve) => (c.resolve = resolve))
      actor.emit('barkstart', { name: id })
      actor.emit('speechstart', { text: barks[id].text })
      caption()
      return result
    }
  }
  function watch(p) {
    function interrupt() {
      clear(p)
      if (!calls.get(p)?.manual) end(p)
    }
    p.on('start', interrupt)
    p.on('pairend', interrupt)
    p.on('sound', ({ name, gain, rate = 1, scripted = false }) => {
      const call = Object.hasOwn(barks, name)
      if (call && !scripted) {
        return bark(p, name, false, gain, rate)
      }
      if (muted || (!call && !Object.hasOwn(effects, name))) return
      const src = mix.play(
        name,
        gain ?? (call ? 0.326 : 0.174),
        rate * (call ? 1 : p.white ? 1.073 : 0.972),
        p.white,
      )
      if (!src) return
      if (!sounds.has(p)) sounds.set(p, [])
      const live = sounds.get(p)
      if (live.length >= 7) live.shift().stop()
      live.push(src)
    })
  }
  function step(dt) {
    for (const [actor, c] of calls) {
      c.t += dt * c.rate
      const time = c.source?.elapsed ?? c.t
      if (time >= barkDuration(c.id) || c.t > barkDuration(c.id) + 0.6) end(actor, 'finished')
      else {
        const [open, round] = jaw(c.id, time)
        const level = c.source?.level(time) ?? 1
        actor.setMouth(open * (0.28 + 0.72 * level), round)
      }
    }
    for (const [actor, list] of sounds) {
      if (list.every((s) => s.elapsed > 1)) sounds.delete(actor)
    }
  }
  return {
    stop,
    bark,
    step,
    watch,
    end,
    endManual(actor) {
      if (calls.get(actor)?.manual) end(actor)
    },
    get active() {
      return !!calls.size
    },
    get muted() {
      return muted
    },
    set muted(value) {
      muted = !!value
      if (muted) stop()
    },
    mix: mix.levels,
    capture: mix.capture,
    dispose() {
      stop()
      mix.dispose()
    },
  }
}
