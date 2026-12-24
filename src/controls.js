import * as T from 'three'
import { v, clamp, pi } from './shapes'
import { beginGrab, moveGrab, release } from './motion'
import { unlock } from './sound'

export function controls(canvas, camera, pets, time, action) {
  const ray = new T.Raycaster(),
    plane = new T.Plane()
  const picks = pets.flatMap((p) => p.targets)
  const axis = v(),
    center = v(),
    target = v(),
    pan = v()
  const ndc = new T.Vector2(),
    touches = new Map()
  let yaw = 0,
    elevation = 0.213,
    zoom = 1,
    az = 0,
    el = 0.213,
    magnify = 1
  let mode = '',
    last,
    held = null,
    pinch = null,
    tap = -1
  const input = { pointer: null, canFrame: true }
  const gaze = new Map(pets.map((p) => [p, { turn: 0, nod: 0 }]))
  // Track the entire document, including the scene selector and toolbar.
  // A still mouse remains a target. Touch gestures never leave a ghost cursor.
  function leave() {
    input.pointer = null
  }
  function track(e) {
    if (
      e.pointerType === 'touch' ||
      e.clientX < 0 ||
      e.clientY < 0 ||
      e.clientX >= innerWidth ||
      e.clientY >= innerHeight
    )
      return leave()
    input.pointer = { x: e.clientX, y: e.clientY, gaze }
  }
  for (const type of ['pointermove', 'pointerdown', 'pointerover', 'pointerup'])
    window.addEventListener(type, track, true)
  document.documentElement.addEventListener('pointerleave', leave)
  window.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget) leave()
  })
  window.addEventListener('pointercancel', leave)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leave()
  })
  const eye = v()
  // Leave room for the character selector below the front edge of the present.
  const dock = document.getElementById('workspace')
  let fit = 0
  function frameDock() {
    const rect = dock.getBoundingClientRect()
    if (!rect.height || document.body.classList.contains('edit')) return
    const inset = innerHeight - rect.top + 10
    fit = 4.15 / Math.max(0.52, 1 - (2 * inset) / innerHeight)
  }
  frameDock()
  new ResizeObserver(frameDock).observe(dock)
  window.addEventListener('resize', frameDock)
  const homeH = () => Math.max(4.88, 6.51 / camera.aspect, fit)
  function coords(x, y) {
    return ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
  }
  function cast(pos) {
    ray.setFromCamera(coords(pos.x, pos.y), camera)
  }
  function hit(pos) {
    cast(pos)
    return ray.intersectObjects(picks, false).find((h) => {
      for (let m = h.object; m; m = m.parent) if (!m.visible) return false
      return true
    })
  }
  const screenPlane = (pos, point) => {
    cast(pos)
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(axis), point)
    return ray.ray.intersectPlane(plane, v())
  }
  function home() {
    input.canFrame = true
    if (held) drop()
    az -= 2 * pi * Math.round(az / (2 * pi))
    yaw = 0
    elevation = 0.213
    zoom = 1
    pan.setScalar(0)
    action.stop()
    for (let pet of pets) pet.lastLook = time()
  }
  input.home = home
  function takeOver() {
    if (action.current === 'demo') {
      yaw = az
      elevation = el
      zoom = magnify
      pan.copy(center).sub(v(0, 1.605, 0))
    }
    input.takeOver?.()
  }
  function zoomBy(pos, factor) {
    input.canFrame = false
    input.zoomOut?.()
    if (action.current) takeOver()
    const z = clamp(zoom * factor, 0.51, Math.max(5.6, homeH() / 1.06))
    if (z === zoom) return
    const focus = screenPlane(pos, center)
    if (focus) {
      const vec = focus.sub(center)
      pan.addScaledVector(vec, ((1 - zoom / z) * magnify) / zoom)
      if (z < 1.06) pan.multiplyScalar(0.73)
      pan.clampLength(0, 3.6)
    }
    zoom = z
  }
  function shift(a, b) {
    input.canFrame = false
    const v0 = screenPlane(a, center),
      v1 = screenPlane(b, center)
    if (v0 && v1) pan.add(v0.sub(v1)).clampLength(0, 4.7)
  }
  const touchSpan = () => {
    const [a, b] = [...touches.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(2, Math.hypot(a.x - b.x, a.y - b.y)) }
  }
  function drop() {
    if (held) release(held, time())
    held = null
    mode = ''
    pinch = null
    canvas.style.cursor = 'grab'
  }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    unlock()
    canvas.setPointerCapture(e.pointerId)
    const pos = { x: e.clientX, y: e.clientY }
    touches.set(e.pointerId, pos)
    if (touches.size > 1) {
      drop()
      mode = 'pinch'
      pinch = touchSpan()
      return
    }
    takeOver()
    const picked = hit(pos)
    last = { ...pos, startX: pos.x, startY: pos.y }
    if (
      e.button === 0 &&
      input.gift?.box.visible &&
      ray.intersectObjects(input.gift.targets, false)[0]?.distance < (picked?.distance ?? Infinity)
    ) {
      input.story()
      return
    }
    if (e.button !== 0 || e.shiftKey) mode = 'pan'
    else if (picked) {
      mode = 'pet'
      held = picked.object.ownerPuppy
      input.select?.(held)
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(axis), picked.point)
      beginGrab(picked, picked.point, time())
    } else mode = 'orbit'
    canvas.style.cursor = 'grabbing'
  })
  canvas.addEventListener('pointermove', (e) => {
    const pos = { x: e.clientX, y: e.clientY }
    if (touches.has(e.pointerId)) touches.set(e.pointerId, pos)
    if (mode === 'pinch' && touches.size > 1) {
      const span = touchSpan()
      shift(pinch, span)
      zoomBy(span, span.d / pinch.d)
      pinch = span
      return
    }
    if (!mode) return
    if (mode === 'pet' && held) {
      cast(pos)
      const point = ray.ray.intersectPlane(plane, v())
      if (point) moveGrab(held, point, time())
    }
    if (mode === 'orbit') {
      input.canFrame = false
      yaw -= ((pos.x - last.x) * 5.9) / Math.min(innerWidth, innerHeight * 1.86)
      elevation = clamp(elevation + ((pos.y - last.y) * 3.9) / innerHeight, 0.048, 1.21)
    }
    if (mode === 'pan') shift(last, pos)
    Object.assign(last, pos)
  })
  function end(e) {
    if (!touches.has(e.pointerId)) return
    if (mode === 'orbit' && Math.hypot(e.clientX - last.startX, e.clientY - last.startY) < 6) {
      if (time() - tap < 0.33) home()
      tap = time()
    }
    touches.delete(e.pointerId)
    if (touches.size < 2) drop()
  }
  for (let name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, end)
  window.addEventListener('blur', () => {
    leave()
    touches.clear()
    drop()
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (held) return
      zoomBy(
        { x: e.clientX, y: e.clientY },
        Math.exp(clamp(-e.deltaY * (e.deltaMode ? 0.052 : 0.00155), -0.52, 0.52)),
      )
    },
    { passive: false },
  )
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('keydown', (e) => {
    if (e.target.matches?.('input,textarea,select')) return
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault()
      home()
    }
  })
  input.update = (dt, shot) => {
    const baseHeight = homeH()
    const ease = 1 - Math.exp(-dt * 14)
    const prime = shot?.weight || 0
    const mix = (a, b) => a + (b - a) * prime
    az += (mix(yaw, (shot?.yaw || 0) + yaw) - az) * ease
    const outdoor = document.body.dataset.place !== 'bedroom'
    el +=
      (mix(
        outdoor ? Math.max(0.064, elevation - (camera.aspect < 0.82 ? 0.022 : 0.081)) : elevation,
        shot?.angle || 0.18,
      ) -
        el) *
      ease
    magnify += (mix(zoom, baseHeight / (shot?.height || baseHeight)) - magnify) * ease
    const H = baseHeight / magnify,
      radius = H / (2 * Math.tan((camera.fov * pi) / 360))
    target.set(0, 1.605, 0).add(pan)
    if (shot) target.lerp(shot.at, prime)
    center.lerp(target, ease)
    camera.position.setFromSphericalCoords(radius, pi * 0.5 - el, az).add(center)
    camera.lookAt(center)
    input.focus = radius
    camera.updateMatrixWorld()
    const pixels = H / radius / canvas.height
    for (const p of pets) {
      p.uniforms.pixels.value = pixels
      // The homepage uses forward idle instead of the SDK's timed nap.
      p.lastLook = time()
      if (!input.pointer) continue
      // Project the resting eyes, avoiding a feedback loop from the last
      // head turn. Each dog looks at the same point from its own position.
      eye.copy(p.home)
      eye.y += p.config.headY + p.config.faceY - 1.46
      eye.project(camera)
      const dx = input.pointer.x - (1 + eye.x) * innerWidth * 0.5
      const dy = input.pointer.y - (1 - eye.y) * innerHeight * 0.5
      const radius = Math.max(86, Math.min(innerWidth, innerHeight) * 0.41)
      const goal = gaze.get(p)
      goal.turn = 0.46 * Math.atan(dx / radius) - 2 * Math.atan2(p.rest.y, p.rest.w)
      goal.nod = 0.344 * Math.atan(dy / radius)
    }
  }
  center.set(0, 1.605, 0)
  return input
}
