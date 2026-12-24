import * as T from 'three'
import { v, group, add, ball, pi, pow, deform } from './shapes'
import { forkedTail, shoulderX, hipX, shoulderY, bindAngle, skinRig, headProfile, muzzle } from './skin'
function proxy(parent, g) {
  const mesh = add(parent, new T.Mesh(g, new T.MeshBasicMaterial({ visible: false })))
  mesh.proxy = true
  return mesh
}
import { plush, softMaterial } from './coat'

function collar(pet) {
  const mesh = group(pet.body, 0, 1.386, 0)
  const mat = softMaterial(pet.uniforms, 0xca1624, 0.87)
  if (typeof document !== 'undefined') {
    const tex = document.createElement('canvas')
    tex.width = 1024
    tex.height = 128
    const ctx = tex.getContext('2d')
    const grd = ctx.createLinearGradient(0, 0, 0, 128)
    for (let [a, c] of [
      [0, '#911622'],
      [0.06, '#c62032'],
      [0.16, '#d72a3a'],
      [0.49, '#d52534'],
      [0.89, '#c31726'],
      [1, '#8c1119'],
    ])
      grd.addColorStop(a, c)
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, 1024, 128)
    for (let y = 0; y < 128; y += 4)
      for (let x = 0; x < 1024; x += 4) {
        ctx.fillStyle = (x + y) % 8 ? '#ffb9a316' : '#6610111f'
        ctx.fillRect(x, y, 2, 3)
      }
    for (let y of [13, 115]) {
      ctx.lineCap = 'round'
      ctx.setLineDash([9, 7])
      ctx.lineWidth = 3.2
      for (let k of [1, 0]) {
        ctx.beginPath()
        ctx.moveTo(0, y + k * 2)
        ctx.lineTo(1024, y + k * 2)
        ctx.strokeStyle = k ? '#860d2288' : '#ff968478'
        ctx.stroke()
      }
    }
    const map = new T.CanvasTexture(tex)
    map.wrapS = T.RepeatWrapping
    map.repeat.x = 3
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    mat.color.set(0xffffff)
    mat.map = map
  }
  const pos = [],
    uv = [],
    ind = []
  const section = [
    [0.71, -0.072, 0],
    [0.737, -0.088, 0],
    [0.76, -0.082, 0.035],
    [0.766, -0.064, 0.12],
    [0.766, 0.065, 0.88],
    [0.76, 0.082, 0.965],
    [0.747, 0.088, 1],
    [0.707, 0.076, 1],
    [0.69, 0, 1],
    [0.71, -0.072, 0],
  ]
  const m = section.length
  for (let i = 0; i <= 144; i++) {
    const a = (i * pi) / 72
    for (let j = 0; j < m; j++) {
      const [r, y, t] = section[j],
        idx = i * m + j
      pos.push(r * 1.048 * Math.sin(a), y * 0.688 + 0.021 * Math.sin(a) ** 2, r * 0.927 * Math.cos(a))
      uv.push(i / 144, t)
      if (i * j > 0) ind.push(idx - m - 1, idx - 1, idx, idx - m - 1, idx, idx - m)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ind)
  g.computeVertexNormals()
  pet.hit(add(mesh, new T.Mesh(g, mat)), 'collar')
  return mesh
}

// The soft cap, pick volume and contact sphere share the same centre.
// This pivot is outside the mirrored proxy so +Y always means toes, +Z pads.
function palmPads(pet, joint, side) {
  const size = pet.config.arms
  const hand = group(joint, side * 0.191 * size, -0.341 * size, 0.037 * size)
  hand.rotation.x = 1.71
  hand.scale.setScalar(size)
  function cushion(u, v, rx, ry, rz, roll = 0) {
    const dir = new T.Vector3(u, v, Math.sqrt(0.198 ** 2 - u * u - v * v)).normalize()
    const pad = ball(hand, pet.pad, 0, 0, 0, rx, ry, rz)
    pad.position.copy(dir).multiplyScalar(0.191)
    pad.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir)
    pad.rotateZ(roll)
  }
  for (const s of [-1, 0, 1]) cushion(0.078 * s, 0.079 - 0.028 * s * s, 0.032, 0.04, 0.024, -s * 0.36)
  cushion(0, -0.039, 0.08, 0.061, 0.027)
  for (const s of [-1, 1]) cushion(0.036 * s, -0.058, 0.049, 0.037, 0.019)
  return hand
}
function solePads(pet, parent, scale, x, y, z) {
  const hand = group(parent, x, y, z)
  hand.rotation.x = pi * 0.5
  hand.scale.setScalar(scale)
  const material = pet.pad
  for (let s of [-1, 0, 1]) {
    const toe = ball(
      hand,
      material,
      s * 0.122,
      0.129 - 0.048 * s * s,
      -0.01 - 0.007 * Math.abs(s),
      0.051,
      0.064,
      0.037,
    )
    toe.rotation.z = -s * 0.36
  }
  ball(hand, material, 0, -0.054, 0, 0.132, 0.101, 0.039)
  for (let s of [-1, 1]) ball(hand, material, s * 0.061, -0.077, 0.002, 0.075, 0.061, 0.025)
}

import { characters } from './characters'
import { buildFace, expression } from './face'
export { expression }

function sculptHead(pet) {
  const { white, config: c, head } = pet
  const [rx, ry, rz] = c.head
  // Under the forehead the cheeks flare, then tuck under the muzzle.
  const f = (t) => headProfile(t, white)
  const surface = deform(
    (x, y, z) => {
      return [x * rx * f(y), y * ry, z * rz * muzzle(y)]
    },
    56,
    40,
  )
  const depth = (x, y) => {
    const t = y / ry
    return rz * muzzle(t) * Math.sqrt(Math.max(0.003, 1 - t * t - (x / (f(t) * rx)) ** 2))
  }
  pet.hit(proxy(head, surface), 'head')
  buildFace(pet, depth)
}

function ear(pet, s) {
  const c = pet.config
  const [x0, y0, z0] = c.earOrigin
  const [w, h, d] = c.earSize
  const joint = group(pet.head, s * x0, y0, z0)
  const mirror = group(joint)
  mirror.scale.x = s
  const shape = pet.white
    ? deform((x, y, z) => [
        0.223 + w * pow(x, 0.88) * (1 + 0.054 * y) + 0.077 * y,
        0.034 + h * pow(y, 0.875) + 0.022 * x,
        d * z - 0.052 * x + 0.027 * y - 0.067 * Math.max(z, 0) * Math.exp(-5 * (x * x + y * y)),
      ])
    : deform((x, y, z) => {
        const k = (1 - y) * 0.5
        return [
          0.018 + 0.398 * Math.sin(k * 1.93) + x * w * (0.97 + 0.17 * k),
          0.113 - 0.876 * k + 0.028 * x + (h - 0.256) * y,
          d * z * (0.9 + 0.13 * k) + 0.225 * k,
        ]
      })
  pet.hit(plush(pet, mirror, shape, 'ear', c.fur * 0.94, 14000), 'ear', s)
  return joint
}

function arm(pet, s) {
  const joint = group(pet.body, shoulderX * s, shoulderY, 0.145)
  const hand = group(joint)
  hand.scale.set(s, 1, 1).multiplyScalar(pet.config.arms)
  const shape = deform((x, y, z) => [
    0.136 - 0.083 * y + 0.224 * x * (1 - 0.095 * y),
    0.352 * pow(y, 0.82) - 0.194,
    0.236 * z - 0.062 * y,
  ])
  proxy(hand, shape)
  pet.palms.push(palmPads(pet, joint, s))
  pet.hit(joint, 'arm', s)
  return joint
}

function shoulder(pet, side) {
  const bone = group(pet.body, shoulderX * side, shoulderY, 0.145)
  bone.rotation.z = side * bindAngle * 0.5
  return bone
}

function foot(pet, s) {
  const hip = group(pet.body, hipX * s, 0.553, 0.084)
  const shape = deform((x, y, z) => [
    0.308 * pow(x, 0.921) * (1 - 0.08 * y),
    0.396 * pow(y, 0.81) - 0.123,
    0.361 * pow(z, 0.91) + 0.05 - 0.062 * y,
  ])
  const leg = group(hip)
  proxy(leg, shape)
  leg.scale.setScalar(pet.config.feet)
  solePads(pet, leg, 1.025, 0, -0.509, 0.066)
  pet.hit(leg, 'foot', s)
  return hip
}

export function createPuppy(kind = 'white', overrides = {}) {
  if (!Object.hasOwn(characters, kind)) throw Error('Unknown character ' + kind)
  const white = kind === 'white'
  const config = { ...characters[kind], ...overrides }
  const pet = {
    kind,
    white,
    config,
    targets: [],
    palms: [],
    coats: [],
    uniforms: {
      grab: { value: v() },
      pull: { value: v() },
      breeze: { value: v() },
      headCenter: { value: v(0, config.headY, 0) },
      palmNormals: { value: [v(0, -1, 0), v(0, -1, 0)] },
      pawCenters: { value: [v(-0.88, 0.71, 0.19), v(0.88, 0.71, 0.19)] },
      footCenters: { value: [v(-hipX, 0.32, 0.13), v(hipX, 0.32, 0.13)] },
      pixels: { value: 0.002 },
      snow: { value: white ? 1 : 0 },
      blush: { value: 0 },
      baseTint: { value: new T.Color(config.coat).convertLinearToSRGB() },
      warmth: { value: 1 },
    },
    hit(obj, part, side = 0) {
      obj.traverse((m) => {
        if (!m.isMesh || m.material.defines?.FIBER) return
        m.userData = { part, side }
        m.ownerPuppy = this
        this.targets.push(m)
      })
    },
  }
  const mat = (...args) => softMaterial(pet.uniforms, ...args)
  pet.ink = mat(config.ink, 0.95)
  pet.eyeMat = mat(config.ink, 0.81)
  pet.inner = mat(0x571829)
  pet.tongue = mat(0xe36775)
  pet.pad = mat(config.pad, 0.84)
  pet.pad.emissive.set(0xd65383).multiplyScalar(0.095)
  pet.root = new T.Group()
  pet.root.position.y = 1.46
  pet.body = group(pet.root, 0, -1.46, 0)
  const [rx, ry, rz] = config.body
  const core = proxy(
    pet.body,
    deform((x, y, z) => [x * rx, 1.01 + y * ry, z * rz]),
  )
  pet.hit(core, 'body')
  pet.neck = group(pet.body, 0, 1.43, 0)
  pet.head = group(pet.neck, 0, config.headY - 1.43, 0)
  sculptHead(pet)
  pet.ears = [ear(pet, -1), ear(pet, 1)]
  pet.arms = [arm(pet, -1), arm(pet, 1)]
  pet.legs = [foot(pet, -1), foot(pet, 1)]
  pet.shoulders = [-1, 1].map((side) => shoulder(pet, side))
  pet.forearms = [-1, 1].map((side) => group(pet.body, side * 1.033, shoulderY, 0.164))
  pet.thighs = [-1, 1].map((side) => group(pet.body, 0.351 * side, 0.69, 0.061))
  pet.skin = plush(pet, pet.body, skinRig(pet), 'skin', config.fur, 14500)
  if (!white) pet.collar = collar(pet)
  const tail = (pet.tail = group(pet.body, 0, 0.61, white ? -0.566 : -0.606))
  const geometry = white
    ? deform((x, y, z) => [0.164 * x, 0.153 * y + 0.035, 0.183 * z - 0.167], 40, 30)
    : forkedTail()
  pet.hit(plush(pet, tail, geometry, 'tail', config.fur * (white ? 1 : 0.77), 15300), 'tail')
  pet.joints = {
    root: pet.root,
    body: pet.body,
    head: pet.head,
    neck: pet.neck,
    tail,
    leftEar: pet.ears[0],
    rightEar: pet.ears[1],
    leftPalm: pet.palms[0],
    rightPalm: pet.palms[1],
    leftArm: pet.arms[0],
    rightArm: pet.arms[1],
    leftShoulder: pet.shoulders[0],
    rightShoulder: pet.shoulders[1],
    leftForearm: pet.forearms[0],
    rightForearm: pet.forearms[1],
    leftThigh: pet.thighs[0],
    rightThigh: pet.thighs[1],
    leftLeg: pet.legs[0],
    rightLeg: pet.legs[1],
  }
  for (const [name, node] of Object.entries(pet.joints)) node.name = name
  pet.root.name = kind
  if (pet.collar) pet.collar.name = 'collar'
  expression(pet)
  pet.dispose = () => {
    pet.skeleton.dispose()
    pet.root.removeFromParent()
    const resources = new Set()
    pet.root.traverse((o) => {
      if (o.isMesh) {
        resources.add(o.geometry)
        resources.add(o.material)
        if (o.material.map) resources.add(o.material.map)
      }
    })
    resources.forEach((resource) => resource.dispose())
  }
  return pet
}
