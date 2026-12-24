import * as T from 'three'
import { v, clamp } from './shapes'

// Compound rounded volumes. Hard cores keep torsos and heads apart.
// Ears, paws, nose and cheeks report contacts without jamming a handshake.
export function colliders(p) {
  const balls = []
  const add = (part, node, x, y, z, r, solid = false) =>
    balls.push({ part, node, local: v(x, y, z), center: v(), base: r, radius: r, solid })
  const c = p.config
  add('head', p.head, 0, 0, 0, c.head[1] * 1.012, true)
  add('torso', p.body, 0, 1.01, 0, c.body[2] * 1.035, true)
  add('nose', p.head, 0, c.faceY, c.head[2] + 0.091, 0.087)
  for (const [i, s] of [-1, 1].entries()) {
    const side = s < 0 ? 'left' : 'right'
    add(side + 'Cheek', p.head, 0.491 * s, -0.153, 0.011, c.head[0] * 0.536, true)
    add(side + 'Hip', p.body, 0.31 * s, 0.635, 0, c.body[0] * 0.56, true)
    add(
      side + 'Ear',
      p.ears[i],
      s * (p.white ? 0.23 : 0.365),
      p.white ? 0.033 : -0.306,
      p.white ? 0.026 : 0.14,
      c.earSize[0],
    )
    add(side + 'Paw', p.arms[i], s * 0.191 * c.arms, -0.341 * c.arms, 0.037 * c.arms, 0.203 * c.arms)
    add(side + 'Foot', p.legs[i], 0, -0.136, 0.037, 0.327 * c.feet)
  }
  add('tail', p.tail, 0, p.white ? 0.035 : 0.084, p.white ? -0.167 : -0.214, p.white ? 0.179 : 0.178)
  const scale = v()
  function update() {
    p.root.updateWorldMatrix(true, true)
    for (const b of balls) {
      b.center.copy(b.local).applyMatrix4(b.node.matrixWorld)
      scale.setFromMatrixScale(b.node.matrixWorld)
      b.radius = b.base * Math.cbrt(Math.abs(scale.x * scale.y * scale.z))
    }
  }
  update()
  return { balls, update }
}
function shift(p, delta) {
  const parent = p.root.parent
  if (parent) {
    const target = p.root.getWorldPosition(v()).add(delta)
    p.root.position.copy(parent.worldToLocal(target))
  } else p.root.position.add(delta)
  for (const b of p.colliders.balls) b.center.add(delta)
  p.root.updateMatrixWorld()
}
export function contactSolver() {
  let active = new Map()
  return function solve(pets, { soft = false } = {}) {
    const contacts = new Map()
    for (let i = 0; i < pets.length; i++)
      for (let j = i + 1; j < pets.length; j++) {
        const a = pets[i],
          b = pets[j]
        const key = a.root.uuid + b.root.uuid
        const allow = typeof soft === 'function' ? soft(a, b) : soft
        let record = null
        for (let pass = 0; pass < 4; pass++) {
          let depth = 0,
            normal = null
          for (const u of a.colliders.balls)
            for (const w of b.colliders.balls) {
              const d = u.center.distanceTo(w.center)
              const overlap = u.radius + w.radius - d
              if (pass === 0 && overlap > -0.005 && (!record || record.depth < overlap))
                record = { part: u.part, otherPart: w.part, depth: overlap }
              if (!u.solid || !w.solid) continue
              const pen = overlap - (allow ? 0.115 : 0.013)
              if (pen <= depth) continue
              const dir = w.center.clone().sub(u.center)
              if (!a.grab?.carry && !b.grab?.carry) dir.y = 0
              if (dir.lengthSq() < 1e-8) dir.x = 1
              normal = dir.normalize()
              depth = pen
            }
          if (!normal) break
          const wa = a.grab?.carry ? 0.12 : b.grab?.carry ? 0.88 : 0.5
          if (!pass) {
            const speed = normal.dot(a.velocity.clone().sub(b.velocity))
            if (speed > 0) {
              a.velocity.addScaledVector(normal, -speed * wa * 1.17)
              b.velocity.addScaledVector(normal, speed * (1 - wa) * 1.17)
            }
            if (!active.has(key) && !allow) {
              const impact = clamp(speed * 0.14, 0.12, 1)
              for (const p of [a, b]) {
                p.wobble -= impact * 1.08
                p.reaction = impact > 0.37 ? 'oh' : 'wink'
                p.which = p === a ? 1 : -1
                p.touched = p.now ?? 0
              }
            }
          }
          const diff = normal.multiplyScalar(depth)
          shift(a, diff.clone().multiplyScalar(-wa))
          shift(b, diff.multiplyScalar(1 - wa))
        }
        if (record) {
          contacts.set(key, [a, b])
          if (!active.has(key)) {
            a.emit('collision', { other: b, ...record })
            b.emit('collision', {
              other: a,
              part: record.otherPart,
              otherPart: record.part,
              depth: record.depth,
            })
          }
        }
      }
    for (const [key, [a, b]] of active)
      if (!contacts.has(key)) {
        a.emit('separate', { other: b })
        b.emit('separate', { other: a })
      }
    active = contacts
    return contacts.size
  }
}
export function debugBalls(scene) {
  const geo = new T.SphereGeometry(1, 12, 9)
  const mats = [0x0a9c9a, 0xf64379].map(
    (color) =>
      new T.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.49, wireframe: true }),
  )
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  return {
    group,
    update(pets) {
      if (!group.visible) return
      let i = 0
      for (const p of pets)
        for (const b of p.colliders.balls) {
          let m = group.children[i++]
          if (!m) {
            m = new T.Mesh(geo, mats[Number(b.solid)])
            m.renderOrder = 300
            group.add(m)
          }
          m.visible = true
          m.position.copy(b.center)
          m.scale.setScalar(b.radius)
        }
      for (; i < group.children.length; i++) group.children[i].visible = false
    },
    dispose() {
      group.removeFromParent()
      geo.dispose()
      mats.forEach((m) => m.dispose())
    },
  }
}
