import { pairCues, cueEvents } from './cues'
import { duo, pairs } from './pairs'
import { contactSolver } from './physics'
const personalities = {
  white: {
    energy: 0.86,
    social: 0.61,
    favourites: ['peek', 'tiptoe', 'ears', 'curious', 'sniff', 'bounce', 'scratch', 'think', 'please'],
  },
  gold: {
    energy: 0.56,
    social: 0.72,
    favourites: ['wag', 'nodOff', 'listen', 'curious', 'yawn', 'groom', 'shiver', 'bow', 'groove'],
  },
}
const pick = (list) => list[Math.floor(Math.random() * list.length)]
export function ensemble(pets, { physics = true, autonomous = false } = {}) {
  const solve = contactSolver()
  let job = null,
    quiet = 0,
    next = 5,
    autoplay = autonomous
  function stop(status = 'interrupted') {
    const old = job
    if (!old) return
    job = null
    for (const p of old.members) p.emit('pairend', { name: old.name, status })
    old.resolve(status)
  }
  function touch() {
    quiet = 0
    next = 4 + Math.random() * 4
  }
  function pair(name, a = pets[0], b = pets.find((p) => p !== a)) {
    if (!Object.hasOwn(pairs, name) || a === b || ![a, b].every((p) => pets.includes(p)))
      throw Error('选择一个双人动作和两只不同的小狗')
    stop()
    touch()
    for (const p of [a, b]) {
      p.play('idle')
      p.emit('pairstart', { name, other: p === a ? b : a })
    }
    return new Promise((resolve) => {
      job = { members: [a, b], name, resolve, elapsed: 0 }
    })
  }
  function auto(dt) {
    if (!autoplay || !pets.length || job || pets.some((p) => p.grab || p.voice || p.clip !== 'idle')) return
    quiet += dt
    if (quiet < next) return
    const p = pick(pets),
      c = { ...personalities[p.kind], ...p.config.personality }
    touch()
    next += 4 * (1 - c.energy)
    if (pets.length > 1 && Math.random() < c.social * 0.62)
      pair(pick(['mirror', 'greet', 'secret', 'nuzzle', 'sneezeTogether', 'relay', 'highFive', 'request']), p)
    else p.play(pick(c.favourites), { speed: 0.81 + c.energy * 0.35 })
  }
  return {
    pair,
    stop,
    touch,
    get current() {
      return job?.name
    },
    set auto(value) {
      autoplay = !!value
      touch()
    },
    get auto() {
      return autoplay
    },
    update(dt, time, override, pointer) {
      if (override) {
        stop()
        touch()
      } else auto(dt)
      let duoPoses
      if (job) {
        const previous = job.elapsed
        job.elapsed += dt
        cueEvents(pairCues[job.name], previous, job.elapsed, ...job.members)
        if (job.elapsed >= pairs[job.name][1]) stop('finished')
        else duoPoses = duo(job.name, ...job.members, job.elapsed)
      }
      const results = pets.map((p, i) => {
        let pose = override?.[i] ?? duoPoses?.get(p)
        const other = pets.find((o) => o !== p)
        if (!pose && p.clip === 'idle' && !p.voice && other?.voice && !p.grab) {
          pose = p.poseAt(p.emotion, 'idle', time)
          pose.action = true
          pose.turn = 0.326 * Math.sign(other.root.position.x - p.root.position.x)
          pose.nod = 0.034 + 0.052 * Math.sin(time * 4)
        }
        return p.update(dt, { pose, other, time, pointer })
      })
      if (physics)
        solve(pets, {
          soft: (a, b) =>
            !!override ||
            !!(job && job.name !== 'bump' && job.members.includes(a) && job.members.includes(b)),
        })
      return results
    },
  }
}
export { pairs }
