import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  createActor,
  contactSolver,
  sampleMotion,
  validateMotion,
  movements,
  expressions,
  ensemble,
  pairs,
} from 'maltese-and-goldie'
const gold = createActor('gold', { density: 0.02, x: -1.49 }),
  white = createActor('white', { density: 0.02, x: 1.49 })
const pets = [gold, white]
for (const p of pets) {
  p.update(1 / 60)
  assert(!p.opening.visible && p.smile.visible && p.uniforms.blush.value === 0)
  for (const joint of ['leftShoulder', 'rightShoulder', 'leftThigh', 'rightThigh']) assert(p.joints[joint])
}
// The main coat must be one closed surface with normalized weights.
for (const { skin } of pets) {
  const {
    index,
    attributes: { position, skinWeight },
  } = skin.geometry
  const n = position.count,
    edges = new Map(),
    parent = Array.from({ length: n }, (_, i) => i)
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3))
      const key = Math.min(a, b) * n + Math.max(a, b)
      edges.set(key, (edges.get(key) || 0) + 1)
      parent[find(a)] = find(b)
    }
  }
  assert(
    [...edges.values()].every((x) => x === 2),
    'open or non-manifold coat edge',
  )
  for (let i = 0; i < n; i++) {
    assert.equal(find(i), find(0), 'disconnected coat')
    const w = skinWeight.array.subarray(i * 4, i * 4 + 4)
    assert(w.every((v) => v >= -1e-6) && Math.abs(w.reduce((a, b) => a + b) - 1) < 1e-5)
  }
}
// The rump tuft is short in profile. Inspect the actual bound surface
// and ensure the outboard palm cannot accidentally follow the neck.
const tail = gold.tail.children[0].geometry
tail.computeBoundingBox()
const ratio = -tail.boundingBox.min.z / (2 * gold.config.head[0])
assert(ratio > 0.145 && ratio < 0.225, 'tail length relative to head width ' + ratio)
for (const p of pets) {
  const { position, skinIndex, skinWeight } = p.skin.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getX(i)) < 1.16 || position.getY(i) > 1.25) continue
    for (let j = 0; j < 4; j++)
      if (skinIndex.array[4 * i + j] === 1) assert(skinWeight.array[4 * i + j] < 0.001, 'head drives palm')
  }
}
// Check the actual lowest deformed fleece vertex, not just the hip pivot.
for (const pet of pets) {
  const { position } = pet.skin.geometry.attributes
  const point = pet.root.position.clone(),
    candidates = []
  for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.27) candidates.push(i)
  for (const clip of ['sit', 'walk', 'turn']) {
    pet.play('idle')
    for (let i = 0; i < 30; i++) pet.update(1 / 30)
    pet.play(clip)
    for (let i = 0; i < 48; i++) {
      pet.update(1 / 30)
      if (i % 4 !== 0) continue
      pet.root.updateMatrixWorld(true)
      let floor = Infinity
      for (const j of candidates) {
        pet.skin.getVertexPosition(j, point).applyMatrix4(pet.skin.matrixWorld)
        floor = Math.min(floor, point.y)
      }
      assert(floor > -0.061 && floor < 0.062, pet.kind + ' ' + clip + ' ground level ' + floor)
    }
  }
  pet.play('idle')
}
const cast = ensemble(pets)
const motion = JSON.parse(await readFile('motions/hello.json', 'utf8'))
assert.equal(sampleMotion(motion, 0.5).rightArm, 91)
assert.throws(() => validateMotion({ ...motion, keyframes: [{ time: 0, leftArm: 128 }] }))
assert.throws(() => validateMotion({ ...motion, keyframes: [{ time: 1 }, { time: 0.4 }] }))
assert.throws(() => validateMotion({ ...motion, keyframes: [{ time: 1, expression: 'nope' }] }))
assert.throws(() => validateMotion({ ...motion, base: 'constructor' }))
const events = []
white.on('keyframe', (e) => events.push(e.name))
white.play(await white.loadMotion(motion))
for (let i = 0; i < 100; i++) white.update(1 / 30)
assert.equal(white.clip, 'idle')
assert.deepEqual(events, ['hello'])
const layered = gold.play('walk').layer({ rightArm: 76 }).setMouth(0.62, 0.55).update(0.031)
assert.equal(layered.open, 0.62)
assert.equal(layered.hand[1], 1)
gold.layer(null).setMouth(null)
// Two perpendicular chords on each bind-pose cross-section form a 3x2
// matrix in the posed mesh. Its smaller singular value detects pinching
// in any orientation, even when the limb points straight at the camera.
const probes = new Map()
for (const p of pets) {
  const position = p.skin.geometry.attributes.position
  const rings = []
  for (const side of [-1, 1])
    for (const r of [0.94, 1.025, 1.104, 1.138, 1.18]) {
      const ids = []
      for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        let best = Infinity,
          id
        for (let j = 0; j < position.count; j++) {
          const d =
            (position.getX(j) - side * r) ** 2 +
            (position.getY(j) - 1.022 - 0.2 * Math.cos(a)) ** 2 +
            (position.getZ(j) - 0.17 - 0.2 * Math.sin(a)) ** 2
          if (d < best) {
            best = d
            id = j
          }
        }
        ids.push(id)
      }
      rings.push(ids)
    }
  probes.set(p, rings)
}
const [u, v, point] = Array.from({ length: 3 }, () => gold.root.position.clone())
const previous = new WeakMap()
// Read the six cushions from the actual model. A correct contact normal
// alone cannot catch an upside-down toe row or mirrored node hierarchy.
function palm(p, i) {
  const pivot = p.palms[i]
  const at = (node) => node.getWorldPosition(point.clone())
  const toes = at(pivot.children[1])
  const base = at(pivot.children[3])
  return {
    center: at(pivot),
    normal: point.clone().set(0, 0, 1).transformDirection(pivot.matrixWorld),
    tips: toes.sub(base).normalize(),
  }
}
function finite(p) {
  for (const [a, b, c, d] of probes.get(p)) {
    p.skin.getVertexPosition(a, u).sub(p.skin.getVertexPosition(c, point))
    p.skin.getVertexPosition(b, v).sub(p.skin.getVertexPosition(d, point))
    const min = Math.sqrt(
      0.5 * (u.lengthSq() + v.lengthSq() - Math.hypot(u.lengthSq() - v.lengthSq(), 2 * u.dot(v))),
    )
    assert(min > 0.3, p.kind + ' ' + (cast.current || p.clip) + ' pinched forearm ' + min)
  }
  for (const pivot of p.palms) {
    const direction = pivot.getWorldQuaternion(pivot.quaternion.clone())
    const last = previous.get(pivot)
    if (last) assert(last.angleTo(direction) < 0.75, 'palm discontinuity in ' + (cast.current || p.clip))
    previous.set(pivot, direction)
  }
  for (const arm of p.arms) {
    const last = previous.get(arm)
    if (last) assert(last.angleTo(arm.quaternion) < 0.46, 'abrupt wrist rotation in ' + p.clip)
    previous.set(arm, arm.quaternion.clone())
  }
  for (const arm of p.arms) assert.deepEqual(arm.scale.toArray(), [1, 1, 1], 'paw pads must stay round')
  for (const bone of p.shoulders) assert(bone.position.y < 1.1, 'shoulder above collar line')
  for (const b of p.colliders.balls) assert(Number.isFinite(b.center.length()) && b.radius > 0)
  for (const joint of Object.values(p.joints)) assert(joint.matrixWorld.elements.every(Number.isFinite))
}
for (const p of pets) {
  assert.equal(p.colliders.balls.length, 14)
  for (const k in expressions) {
    p.setExpression(k)
    for (let j = 0; j < 14; j++) p.update(0.04)
    for (const side of p.eyes) assert.equal(Object.values(side).filter((o) => o.visible).length, 1)
    finite(p)
  }
  p.setExpression('smile')
  for (const [key, [, end]] of Object.entries(movements)) {
    p.play(key)
    const n = Number.isFinite(end) ? Math.ceil(end * 24) + 2 : 48
    for (let i = 0; i < n; i++) {
      p.update(1 / 24)
      finite(p)
    }
  }
  p.play('idle')
}
let time = 2000
for (const [key, [, duration]] of Object.entries(pairs)) {
  const job = cast.pair(key, white, gold)
  let gap = 100
  for (let i = 0; i < duration * 30 + 2; i++) {
    cast.update(1 / 30, (time += 1 / 30))
    for (const p of pets) finite(p)
    const c = (p, id) => p.colliders.balls.find((b) => b.part === id).center
    if (key === 'highFive') gap = Math.min(gap, c(white, 'leftPaw').distanceTo(c(gold, 'rightPaw')))
    if (key === 'nose') gap = Math.min(gap, c(white, 'nose').distanceTo(c(gold, 'nose')))
  }
  assert.equal(await job, 'finished')
  if (key === 'highFive') assert(gap < 0.38, 'paw gap ' + gap)
  if (key === 'nose') assert(gap < 0.204, 'nose gap ' + gap)
}
// The paws meet on the sound cue. Measure after updating the colliders for that frame.
for (const p of pets) {
  let claps = 0
  const off = p.on('sound', (e) => {
    if (e.name === 'slap') claps++
  })
  p.wear({ outfit: 'berry', accessory: 'bow' })
  for (const id of ['clap', 'jumpTurn', 'chaseTail', 'tumble']) {
    p.play('idle')
    for (let i = 0; i < 60; i++) p.update(1 / 60)
    p.play(id)
    const q = p.root.quaternion.clone()
    for (let j = 0; j < movements[id][1] * 60 + 10; j++) {
      const n = claps
      p.update(1 / 60)
      if (n !== claps) {
        const paws = p.colliders.balls.filter((b) => b.part.endsWith('Paw'))
        const gap = paws[0].center.distanceTo(paws[1].center)
        const left = palm(p, 0),
          right = palm(p, 1)
        assert(left.normal.dot(right.normal) < -0.96 && left.tips.y > 0.9 && right.tips.y > 0.9)
        assert(gap < 0.405, p.kind + ' clap contact missed ' + gap)
      }
      assert(q.angleTo(p.root.quaternion) < 0.145, id + ' sudden rotation at ' + j / 60)
      q.copy(p.root.quaternion)
    }
  }
  assert.equal(claps, 6)
  for (const id of ['wave', 'bye', 'heart', 'hide', 'groom', 'chinPaws', 'sit']) {
    p.play('idle')
    for (let i = 0; i < 48; i++) p.update(1 / 60)
    p.play(id)
    for (let i = 0; i < 65; i++) p.update(1 / 60)
    for (const i of [0, 1]) {
      if (id === 'wave' && i !== (p.s > 0 ? 1 : 0)) continue
      const { normal, tips } = palm(p, i)
      if (['wave', 'bye', 'heart'].includes(id)) {
        assert(normal.z > 0.92 && tips.y > 0.84, p.kind + ' ' + id + ' toes must be above pad')
      } else if (id === 'sit') {
        const foot = p.legs[i].children[0].children.find((o) => o.isGroup)
        const up = point.clone().set(0, 1, 0).transformDirection(foot.matrixWorld)
        const forward = point.clone().set(0, 0, 1).transformDirection(p.root.matrixWorld)
        const facing = point.clone().set(0, 0, 1).transformDirection(foot.matrixWorld)
        assert(up.y > 0.94 && facing.dot(forward) > 0.92)
      } else assert(normal.z < -0.65 && tips.y > 0.74, p.kind + ' ' + id + ' palm not facing cheek')
    }
  }
  off()
  // Track the animated sole itself. The swinging foot must rise while
  // the opposite foot stays on the floor through the transfer of weight.
  const mesh = p.skin
  const pos = mesh.geometry.attributes.position
  const sole = [[], []]
  for (let j = 0; j < pos.count; j += 8) if (pos.getY(j) < 0.17) sole[Number(pos.getX(j) > 0)].push(j)
  for (const id of ['walk', 'run', 'sideStep']) {
    p.play('idle')
    for (let i = 0; i < 40; i++) p.update(1 / 30)
    p.play(id)
    const high = [0, 0]
    for (let i = 0; i < movements[id][1] * 30; i++) {
      p.update(1 / 30)
      if (i < 17 || i > movements[id][1] * 30 - 17) continue
      // Match the renderer. SkinnedMesh refreshes bindMatrixInverse here.
      p.root.updateMatrixWorld(true)
      const low = sole.map((ids, k) => {
        let y = Infinity
        for (const j of ids)
          y = Math.min(y, mesh.getVertexPosition(j, point).applyMatrix4(mesh.matrixWorld).y)
        high[k] = Math.max(high[k], y)
        return y
      })
      const ground = Math.min(...low)
      assert(ground > -0.034 && ground < 0.077, p.kind + ' ' + id + ' planted foot y ' + ground)
    }
    assert(
      high.every((y) => y > 0.094),
      p.kind + ' ' + id + ' no swing ' + high,
    )
  }
  p.play('idle')
  const berry = p.root.getObjectByName('outfit_berry')
  assert.equal(berry.parent, p.body)
  assert.equal(p.root.getObjectByName('accessory_bow').parent, p.head)
  assert.throws(() => p.wear({ outfit: 'sailor', accessory: 'unknown' }))
  assert.deepEqual(p.wardrobe, { outfit: 'berry', accessory: 'bow' })
  assert.equal(p.wear({ accessory: 'daisy' }).root.getObjectByName('outfit_berry'), berry)
  assert(!p.root.getObjectByName('accessory_bow'))
  assert.equal(p.wear({ outfit: 'none', accessory: 'none' }), p)
  assert(!berry.parent)
}
for (const leader of pets) {
  const other = leader === gold ? white : gold
  for (const id of ['highFive', 'handInHand', 'patHead', 'comfort', 'hug']) {
    for (let i = 0; i < 50; i++) cast.update(1 / 60, (time += 1 / 60))
    const job = cast.pair(id, leader, other)
    for (let j = 1; j <= Math.ceil(pairs[id][1] * 60) + 3; j++) {
      cast.update(1 / 60, (time += 1 / 60))
      if (id === 'highFive' && j >= 88 && j <= 128) {
        const a = palm(gold, 1),
          b = palm(white, 0)
        assert(a.normal.x > 0.97 && b.normal.x < -0.97 && a.tips.y > 0.94 && b.tips.y > 0.94)
        if (j === 105) assert(a.center.distanceTo(b.center) < 0.41, 'missed high five at cue')
        if (j === 125) assert(a.center.distanceTo(b.center) > 0.57, 'missing high five release')
      }
      if (j === 142 && id === 'handInHand') assert(palm(gold, 1).normal.dot(palm(white, 0).normal) < -0.96)
      if (j === 142 && ['patHead', 'comfort', 'hug'].includes(id)) {
        const target = (id === 'hug' ? other.body : other.head).localToWorld(
          point.clone().set(0, id === 'hug' ? 1 : 0, 0),
        )
        for (const i of id === 'hug' ? [0, 1] : [leader === gold ? 1 : 0]) {
          const a = palm(leader, i)
          assert(a.normal.dot(target.clone().sub(a.center).normalize()) > 0.82, id + ' misses partner')
        }
      }
    }
    assert.equal(await job, 'finished')
  }
}
const dressed = createActor('gold', { density: 0.001, outfit: 'garden', accessory: 'sprout' })
assert.deepEqual(dressed.wardrobe, { outfit: 'garden', accessory: 'sprout' })
assert(dressed.root.getObjectByName('accessory_sprout'))
dressed.dispose()
const solve = contactSolver()
let hits = 0
gold.on('collision', () => hits++)
for (const p of pets) {
  p.root.position.x = 0
  p.colliders.update()
}
solve(pets)
solve(pets)
assert.equal(hits, 1)
assert(gold.root.position.distanceTo(white.root.position) > 1.68)
const job = cast.pair('hug')
cast.stop()
assert.equal(await job, 'interrupted')
for (const p of pets) p.dispose()
console.log(
  'Passed both actors, ' +
    Object.keys(movements).length +
    ' moves, ' +
    Object.keys(expressions).length +
    ' faces, ' +
    Object.keys(pairs).length +
    ' pair routines, JSON validation, layers and contacts',
)
