import { conversations } from './conversations'
import { barks, barkDuration } from './synthesis'
import { clamp, smooth, v } from './shapes'
// One sequence player for both individual calls and conversations.
export function createChat(pets, voice) {
  const speech = document.getElementById('speech')
  const point = v()
  let session
  function stop() {
    if (!session) return
    session = null
    voice.stop()
    speech.hidden = true
    document.body.classList.remove('chatting')
  }
  function say() {
    const [at, who, id] = session.lines[session.index]
    session.time = at
    voice.bark(pets[who], id)
    speech.dataset.who = who
    speech.textContent = barks[id].text
  }
  function start(id, solo) {
    stop()
    document.body.classList.add('chatting')
    const lines = solo ? [[0, pets.indexOf(solo), id]] : conversations[id]
    session = { id, lines, index: 0, time: 0 }
    say()
  }
  function step(dt, camera, poses) {
    if (!session) return false
    session.time += dt
    const { lines, index, time } = session
    if (lines[index + 1] && time >= lines[index + 1][0] && !voice.active) {
      session.index++
      say()
    }
    const [at, speaker, id] = lines[session.index]
    const t = session.time - at
    const duration = barkDuration(id)
    const last = session.index === lines.length - 1
    if (last && t >= duration + 0.42 && !voice.active) {
      stop()
      return false
    }
    const solo = lines.length === 1
    const end = last ? duration + 0.41 : lines[session.index + 1][0] - at
    const gesture = smooth(0, 0.16, t) * smooth(end, end - 0.24, t)
    const attention = smooth(0, 0.24, session.time) * (last ? smooth(end, end - 0.3, t) : 1)
    const level = pets[speaker].voice?.open || 0
    for (let i = 0; i < 2; i++) {
      const p = poses[i],
        side = i ? 1 : -1
      p.action = true
      p.turn = -side * attention * (solo ? 0 : 0.22)
      if (i !== speaker) {
        p.turn -= side * gesture * (solo ? 0.38 : 0.16)
        p.tilt = -side * gesture * 0.137
        p.ear = gesture * 0.17
        p.nod = 0.084 * gesture * Math.sin(t * 8 - 0.8)
        continue
      }
      const soft = id === 'cuddle' || id === 'hushed'
      p.ear = gesture * (0.05 + 0.16 * level)
      p.tail = 0.72 * Math.sin(17 * time) * attention
      p.tilt = side * gesture * (id === 'ask' ? -0.27 : soft ? 0.2 : 0.081)
      p.nod = (soft ? -0.13 : -0.074) * gesture
      if (soft) {
        p.reach = 0.85 * gesture
        p.hold = 0.54 * gesture
        if (gesture > 0.46) p.eyes = id === 'cuddle' ? 'sparkle' : 'sleep'
      } else if (id === 'hello') {
        p.hand[i] = gesture * 0.94
      } else if (id === 'excited') {
        p.offset.y = gesture * (0.084 + level * 0.092)
        p.spread = 0.46 * gesture
        if (gesture > 0.38) p.eyes = 'laugh'
      }
    }
    // Keep the caption near the current head, including on a tall screen.
    pets[speaker].head.getWorldPosition(point)
    point.x += speaker ? 0.94 : -0.94
    point.y += 1.03
    point.project(camera)
    speech.hidden = t > end - 0.08 || Math.abs(point.z) > 1
    const right = innerWidth - Math.max(0, (camera.view?.enabled ? camera.view.offsetX : 0) * 2)
    const x = clamp(((point.x + 1) * innerWidth) / 2, 53, right - 53)
    const top = innerHeight <= 530 ? 78 : innerWidth <= 1040 ? 85 : 99
    speech.style.left = x + 'px'
    speech.style.top = clamp(((1 - point.y) * innerHeight) / 2 - 31, top, innerHeight - 85) + 'px'
    return true
  }
  return {
    step,
    stop,
    start,
    get current() {
      return session?.id
    },
  }
}
