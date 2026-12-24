import * as T from 'three'
import { gait } from './footwork'
import { createActor, movements, validateMotion } from './actor'
import { pairs, ensemble } from './ensemble'
import { debugBalls } from './physics'
import { beginGrab, moveGrab, release } from './motion'
import { v, clamp } from './shapes'
import { voicePlayer } from './voice'
import { listen } from './live'
import { unlock } from './sound'
import { rockers } from './rocker'
import { gift } from './gift'
export * from './actor'
export { pairs, ensemble, listen }
export { barks, effects, effectLabels, synthesize, sampleRate } from './audio'

function shadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d'),
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(77,39,21,.43)')
  grad.addColorStop(0.55, 'rgba(89,47,26,.18)')
  grad.addColorStop(1, 'rgba(86,42,20,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const mesh = new T.Mesh(
    new T.PlaneGeometry(3.29, 2.17),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), depthWrite: false, transparent: true }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
export function createWorld(target, options = {}) {
  const host = typeof target === 'string' ? document.querySelector(target) : target
  if (!host) throw Error('找不到容器')
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: !!options.capture,
  })
  const canvas = renderer.domElement
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
  host.append(canvas)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 1, 0.1, 100)
  if (options.transparent === false) scene.background = new T.Color(options.background ?? 0xffebd7)
  const sun = new T.DirectionalLight(0xffefe0, 1.97)
  sun.position.set(-4, 6, 4)
  scene.add(new T.HemisphereLight(0xfff5e6, 0xffc5b8, 2.02), sun)
  const pets = [],
    ground = new Map(),
    debug = debugBalls(scene),
    cast = ensemble(pets, options)
  const parcel = gift(scene),
    toys = rockers(scene)
  parcel.box.visible = false
  const sound = voicePlayer((text) => options.onCaption?.(text))
  const ray = new T.Raycaster(),
    plane = new T.Plane()
  const abort = new AbortController()
  let mic,
    micId = 0,
    held,
    clock = 0,
    last,
    raf,
    disposed = false,
    pointer,
    angle = 0,
    zoom = 1,
    focus = 0
  const world = {
    get muted() {
      return sound.muted
    },
    set muted(v) {
      sound.muted = v
    },
    unlockAudio: unlock,
    captureAudio: sound.capture,
    setAudioLevels: sound.mix,
    stopAudio: sound.stop,
    scene,
    camera,
    canvas,
    pets,
    cast,
    add,
    remove,
    step,
    dispose,
    resize,
    set debug(b) {
      debug.group.visible = !!b
    },
    get debug() {
      return debug.group.visible
    },
    set autonomous(b) {
      cast.auto = b
    },
    get autonomous() {
      return cast.auto
    },
    view(a = 0, z = 1, x = 0) {
      angle = a
      zoom = clamp(z, 0.45, 2.4)
      focus = x
      resize()
    },
    async playTracks(project) {
      unlock()
      const rows = pets.map((p) => validateMotion(project.tracks[p.kind]))
      if (!rows.length || rows.some((m) => m.duration !== rows[0].duration))
        throw Error('缺少轨道或时长不匹配')
      const names = await Promise.all(pets.map((p, i) => p.loadMotion(rows[i])))
      world.stop()
      pets.forEach((p, i) => p.play(names[i]))
    },
    play(id, order = pets) {
      return cast.pair(id, order[0], order[1])
    },
    stop() {
      cast.stop()
      cast.touch()
      sound.stop()
      world.stopMic()
      for (const p of pets) p.play('idle').layer(null).preview(null)
    },
    async microphone(p, stream) {
      world.stopMic()
      sound.stop()
      const id = micId,
        task = await listen(p, stream)
      if (micId !== id || disposed) {
        task.stop()
        return
      }
      mic = task
    },
    stopMic() {
      micId++
      mic?.stop()
      mic = null
    },
    hit(e) {
      const rect = canvas.getBoundingClientRect()
      const pos = new T.Vector2(
        ((e.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((e.clientY - rect.top) * 2) / rect.height,
      )
      ray.setFromCamera(pos, camera)
      pointer = { ...pos, time: clock }
      return ray
        .intersectObjects(
          pets.flatMap((p) => p.targets),
          false,
        )
        .find((h) => {
          for (let o = h.object; o; o = o.parent) if (!o.visible) return false
          return true
        })
    },
    frame: () => renderer.render(scene, camera),
    snapshot() {
      world.frame()
      return canvas.toDataURL('image/png')
    },
  }
  function resize() {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight)
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, options.pixelRatio ?? 1.75))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const wide = pets.length < 2 ? 3.47 : 6.51
    const height = Math.max(4.08, wide / camera.aspect) / zoom
    const dist = height / (2 * Math.tan(Math.PI / 15))
    camera.position.set(focus + dist * Math.sin(angle), 1.498 + dist * 0.133, dist * Math.cos(angle))
    camera.lookAt(focus, 1.429, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    for (const p of pets) p.uniforms.pixels.value = 0.425 / canvas.height
  }
  function add(kind, config = {}) {
    const p = createActor(kind, { density: options.density ?? 0.65, ...config })
    if (config.x == null && pets.length === 1 && pets[0].home.x === 0) {
      const a = pets[0]
      a.s = -1
      a.home.x = a.root.position.x = -1.482
      p.home.x = p.root.position.x = 1.482
      p.s = 1
    }
    sound.watch(p)
    p.lookAt = (other) => {
      const d = other.root.position.clone().sub(p.root.position)
      return p.layer({ look: clamp((Math.atan2(d.x, d.z) * 180) / Math.PI, -52, 52) })
    }
    p.walkTo = async (target, { gap = 2.58, speed = 1.6 } = {}) => {
      const from = p.home.clone()
      const to = target.root ? target.home.clone() : v(target.x, from.y, target.z)
      if (target.root) {
        const dir = from.clone().sub(to)
        if (dir.lengthSq() < 0.001) dir.x = p.s
        to.addScaledVector(dir.normalize(), gap)
      }
      const d = to.clone().sub(from)
      if (d.length() < 0.01) return 'finished'
      const length = Math.max(0.51, d.length() / Math.max(0.1, speed))
      cast.stop()
      return new Promise((resolve) => {
        let off
        p.play((pose, t) => {
          const f = clamp(t / length)
          const k = Math.sin(Math.PI * f) ** 0.58
          p.home.lerpVectors(from, to, f * f * (3 - 2 * f))
          pose.yaw = Math.atan2(d.x, d.z) * k * 0.88
          gait(pose, t, 12, 0.48, k)
          pose.action = true
          if (t >= length) {
            off()
            p.play('idle')
            resolve('finished')
          }
        })
        off = p.on('interrupt', () => {
          off()
          resolve('interrupted')
        })
      })
    }
    p.on('start', () => {
      if (globalThis.navigator?.userActivation?.isActive) unlock()
    })
    p.expression = p.setExpression
    p.act = (name, opts = {}) => {
      cast.stop()
      cast.touch()
      p.play(name, opts)
      if ((movements[name] && !Number.isFinite(movements[name][1])) || name === 'idle')
        return Promise.resolve('holding')
      return new Promise((resolve) => {
        const done = (status) => {
          off()
          cancel()
          resolve(status)
        }
        const off = p.on('finish', () => done('finished')),
          cancel = p.on('interrupt', () => done('interrupted'))
      })
    }
    p.bark = (id = 'woof') => {
      world.stopMic()
      return sound.bark(p, id)
    }
    // Older integrations can still signal a response. No text is read aloud.
    p.say = (text) =>
      text.trim()
        ? p.bark(/[？?]/.test(text) ? 'ask' : /[！!]/.test(text) ? 'excited' : 'hello')
        : Promise.resolve('finished')
    for (const name in pairs) p[name] = (other) => cast.pair(name, p, other)
    p.interact = (name, other) => cast.pair(name, p, other)
    p.mount = (name, node) => {
      if (!Object.hasOwn(p.joints, name)) throw Error('Unknown joint')
      p.joints[name].add(node)
      return () => node.removeFromParent()
    }
    p.on('grab', () => {
      sound.end(p)
      cast.stop()
      cast.touch()
      p.play('idle')
    })
    scene.add(p.root)
    const shade = shadow()
    scene.add(shade)
    ground.set(p, shade)
    pets.push(p)
    resize()
    return p
  }
  function remove(p) {
    if (!pets.includes(p)) return
    world.stop()
    if (held === p) held = null
    pets.splice(pets.indexOf(p), 1)
    const m = ground.get(p)
    m.removeFromParent()
    m.material.map.dispose()
    m.material.dispose()
    m.geometry.dispose()
    ground.delete(p)
    p.dispose()
    resize()
  }
  function step(dt) {
    if (disposed) return
    dt = clamp(dt, 0, 0.08)
    clock += dt
    sound.step(dt)
    mic?.step(dt)
    options.beforeStep?.(dt, world)
    const poses = cast.update(dt, clock, null, pointer)
    parcel.step(dt, poses, pets, !poses.some((p) => p.gift > 0))
    debug.update(pets)
    toys.step(pets, poses)
    for (const p of pets) {
      const g = ground.get(p),
        pos = p.root.position
      g.position.set(pos.x, 0.004, pos.z)
      g.material.opacity = clamp(1.1 - (pos.y - 1.41) * 1.1, 0.14, 1)
    }
    renderer.render(scene, camera)
  }
  function tick(now) {
    step(last == null ? 1 / 60 : (now - last) * 0.001)
    last = now
    if (!disposed) raf = requestAnimationFrame(tick)
  }
  function on(type, handler) {
    canvas.addEventListener(type, handler, { signal: abort.signal })
  }
  if (options.interactive !== false) {
    on('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return
      const hit = world.hit(e)
      if (!hit) return
      unlock()
      canvas.setPointerCapture(e.pointerId)
      held = hit.object.ownerPuppy
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v()), hit.point)
      beginGrab(hit, hit.point, clock)
    })
    on('pointermove', (e) => {
      if (!e.isPrimary) return
      const hit = world.hit(e)
      canvas.style.cursor = held ? 'grabbing' : hit ? 'grab' : 'default'
      if (held) {
        const at = ray.ray.intersectPlane(plane, v())
        if (at) moveGrab(held, at, clock)
      }
    })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      on(name, (e) => {
        if (!held || !e.isPrimary) return
        release(held, clock)
        held = null
      })
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  if (options.manual !== true) raf = requestAnimationFrame(tick)
  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(raf)
    abort.abort()
    observer.disconnect()
    world.stop()
    for (const p of [...pets]) remove(p)
    sound.dispose()
    debug.dispose()
    toys.dispose()
    parcel.box.traverse((m) => {
      m.geometry?.dispose()
      m.material?.dispose()
    })
    canvas.remove()
    renderer.dispose()
  }
  return world
}
export function definePet(tag = 'maltese-pet') {
  if (customElements.get(tag)) return
  customElements.define(
    tag,
    class extends HTMLElement {
      static observedAttributes = ['outfit', 'accessory']
      attributeChangedCallback(name, old, value) {
        if (!this.world || old === value) return
        for (const p of this.world.pets) p.wear({ [name]: value || 'none' })
      }
      connectedCallback() {
        if (this.world) return
        if (!this.style.display) this.style.display = 'block'
        if (!this.clientHeight) this.style.height = '300px'
        const kind = this.getAttribute('character') || 'both'
        this.world = createWorld(this, {
          interactive: !this.hasAttribute('passive'),
          autonomous: this.hasAttribute('autonomous') || this.hasAttribute('autoplay'),
          physics: this.getAttribute('physics') !== 'false',
          transparent: this.getAttribute('transparent') !== 'false',
        })
        for (const id of kind === 'both' ? ['gold', 'white'] : [kind]) {
          const p = this.world.add(id, {
            outfit: this.getAttribute('outfit') || 'none',
            accessory: this.getAttribute('accessory') || 'none',
          })
          if (this.hasAttribute('expression')) p.setExpression(this.getAttribute('expression'))
          if (this.hasAttribute('motion')) p.play(this.getAttribute('motion'))
        }
        this.dispatchEvent(new CustomEvent('ready', { detail: this.world }))
      }
      disconnectedCallback() {
        this.world?.dispose()
        this.world = null
      }
    },
  )
}
