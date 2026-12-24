import * as T from 'three'
import { group, ball, line, deform, clamp } from './shapes'
import { softMaterial } from './coat'

export function buildFace(pet, depth) {
  const face = (pet.face = group(pet.head)),
    c = pet.config,
    ink = pet.ink,
    k = c.mouthScale
  face.name = 'face'
  const fy = c.faceY
  const z = (x, y) => depth(x, fy + y)
  const draw = (parent, path, r, at = 0.038, mat = ink) =>
    line(
      parent,
      mat,
      path.map(([x, y]) => [x, fy + y, z(x, y) + at]),
      r,
    )
  const highlight = new T.MeshBasicMaterial({ color: 0xfffbe4 })
  const nose = ball(face, ink, 0, fy, z(0, 0) + 0.05, 0.093 * k, 0.073 * k, 0.064)
  nose.name = 'nose'
  nose.geometry = deform((x, y, z) => [x * (1 + 0.197 * y), y, z], 44, 26)
  pet.stem = draw(
    face,
    [
      [0, 0.006],
      [0, -0.08],
      [0, -0.171 * k],
    ],
    0.046 * k,
  )
  pet.stem.name = 'philtrum'
  pet.smile = group(face)
  pet.smile.name = 'smile'
  const path = [
    [0, -0.146],
    [0.04, -0.188],
    [0.104, -0.213],
    [0.166, -0.218],
    [0.228, -0.206],
    [0.28, -0.164],
  ]
  draw(
    pet.smile,
    [
      ...path
        .slice(1)
        .reverse()
        .map(([x, y]) => [-x, y]),
      ...path,
    ].map(([x, y]) => [x * k, y * k]),
    0.046 * k,
    0.046,
  )
  pet.sad = group(face)
  pet.sad.name = 'frown'
  draw(
    pet.sad,
    [
      [-0.263, -0.234],
      [-0.13, -0.193],
      [0, -0.162],
      [0.13, -0.193],
      [0.263, -0.234],
    ],
    0.05,
  )
  pet.lips = { smile: pet.smile, sad: pet.sad }
  for (const [key, path] of Object.entries({
    flat: [
      [-0.124, -0.183],
      [0, -0.18],
      [0.124, -0.183],
    ],
    pout: [
      [-0.06, -0.123],
      [0.036, -0.151],
      [-0.023, -0.185],
      [0.048, -0.221],
      [-0.06, -0.26],
    ],
    wobble: [
      [-0.212, -0.213],
      [-0.14, -0.176],
      [-0.068, -0.212],
      [0, -0.164],
      [0.078, -0.213],
      [0.146, -0.173],
      [0.213, -0.208],
    ],
  })) {
    const o = (pet.lips[key] = group(face))
    o.name = 'lip_' + key
    draw(o, path, 0.033)
  }
  const lick = (pet.lick = group(face))
  lick.name = 'lick'
  ball(lick, ink, 0.098, fy - 0.292, z(0.098, -0.292) + 0.032, 0.107, 0.13, 0.039)
  ball(lick, pet.tongue, 0.098, fy - 0.292, z(0.098, -0.292) + 0.061, 0.079, 0.102, 0.031)
  lick.rotation.x = -0.025
  const rose = softMaterial(pet.uniforms, 0xd94751)
  const opening = (pet.opening = group(face))
  opening.name = 'jaw'
  const patch = deform((x, y, z) => [x, y + 0.184 * x * x, z], 44, 26)
  ball(opening, ink, 0, 0, 0, 1, 1, 0.036).geometry = patch
  ball(opening, pet.inner, 0, 0.022, 0.024, 0.692, 0.666, 0.022).geometry = patch
  ball(opening, pet.tongue, 0, -0.144, 0.043, 0.548, 0.375, 0.009)
  pet.depth = z
  pet.eyes = []
  pet.tears = []
  const water = softMaterial(pet.uniforms, 0x98d9ed, 0.26)
  water.emissive.set(0x4e9cba)
  for (const s of [-1, 1]) {
    const x = c.eyeGap * 0.5 * s,
      r = c.eyeSize
    const eye = {}
    for (let type of [
      'dot',
      'sleep',
      'laugh',
      'pinch',
      'sad',
      'angry',
      'sparkle',
      'tiny',
      'heart',
      'bar',
      'spiral',
      'side',
    ]) {
      eye[type] = group(face)
      eye[type].name = (s > 0 ? 'R_' : 'L_') + type
    }
    const dot = (node, scale = 1) => {
      const m = ball(
        node,
        pet.eyeMat,
        x,
        fy + 0.016,
        z(x, 0.016) + 0.034,
        r * scale,
        r * scale * 1.025,
        0.041,
      )
      m.rotation.y = s * 0.33
      return m
    }
    dot(eye.dot)
    dot(eye.tiny, 0.61)
    dot(eye.side, 0.91).position.x = -0.043
    draw(
      eye.side,
      [
        [x - 0.081, 0.144 + s * 0.046],
        [x + 0.064, 0.137 + s * 0.046],
      ],
      0.021,
    )
    draw(
      eye.bar,
      [
        [x - 0.063, 0.009],
        [x + 0.063, 0.012],
      ],
      0.032,
    )
    draw(
      eye.spiral,
      Array.from({ length: 28 }, (_, i) => [
        x + 0.0035 * i * Math.cos(0.436 * i),
        0.016 + 0.0035 * i * Math.sin(0.436 * i),
      ]),
      0.016,
    )
    const heart = group(eye.heart, x, fy + 0.013, z(x, 0.013) + 0.048)
    heart.rotation.y = s * 0.35
    for (const dir of [-1, 1])
      ball(heart, rose, dir * 0.034, 0, 0, 0.059, 0.094, 0.033).rotation.z = -dir * 0.68
    dot(eye.angry, 0.98)
    draw(
      eye.angry,
      [
        [0.092 * s, 0.113],
        [0.119 * s, 0.173],
      ],
      0.028,
    )
    dot(eye.sparkle, 1.087)
    for (let [a, b, w] of [
      [0.022, 0.028, 0.028],
      [-0.032, -0.018, 0.014],
      [0.005, -0.046, 0.009],
    ]) {
      ball(eye.sparkle, highlight, x + a, fy + 0.016 + b, z(x + a, 0.016 + b) + 0.074, w, w, 0.007)
    }
    draw(
      eye.pinch,
      [
        [x + 0.037 * s, 0.066],
        [x - 0.032 * s, 0.013],
        [x + 0.035 * s, -0.041],
      ],
      0.034,
    )
    // Drowsy eyes flatten to short ink ovals in the tram shots.
    ball(eye.sleep, pet.eyeMat, x, fy + 0.016, z(x, 0.016) + 0.035, r * 1.02, r * 0.58, 0.041).rotation.y =
      s * 0.32
    draw(
      eye.laugh,
      [
        [x - 0.061, 0.006],
        [x - 0.031, 0.026],
        [x, 0.031],
        [x + 0.031, 0.026],
        [x + 0.061, 0.006],
      ],
      0.032,
    )
    draw(
      eye.sad,
      [
        [x - 0.048 * s, 0.037],
        [x - 0.016 * s, 0.002],
        [x + 0.042 * s, -0.01],
      ],
      0.034,
    )
    draw(
      eye.sad,
      [
        [x - 0.089 * s, 0.165],
        [x - 0.04 * s, 0.137],
        [x + 0.036 * s, 0.12],
      ],
      0.021,
    )
    pet.eyes.push(eye)
    const tear = group(face)
    tear.name = s > 0 ? 'R_tear' : 'L_tear'
    ball(tear, water, 0, 0, 0, 0.046, 0.079, 0.034).geometry = deform(
      (x, y, z) => [x * (1 - 0.43 * y), y, z],
      24,
      18,
    )
    ball(tear, highlight, -0.016, -0.011, 0.031, 0.011, 0.019, 0.008)
    pet.tears.push(tear)
  }
  const query = (pet.query = group(face, pet.white ? 0.89 : 0.923, 0.718, pet.white ? 0.45 : 0.26))
  const m = softMaterial(pet.uniforms, 0xffcd35)
  m.emissive.set(0xc58012)
  query.name = 'question'
  line(
    query,
    m,
    [
      [-0.12, 0.143, 0],
      [-0.069, 0.213, 0],
      [0.034, 0.229, 0],
      [0.127, 0.167, 0],
      [0.137, 0.076, 0],
      [0.028, -0.012, 0],
      [0, -0.096, 0],
    ],
    0.042,
  )
  ball(query, m, 0, -0.227, 0, 0.054, 0.054, 0.054)
  const alert = (pet.alert = group(face, 0.67, 0.99, 0.46))
  alert.name = 'alert'
  for (const s of [-1, 0, 1])
    line(
      alert,
      m,
      [
        [s * 0.094, 0.04, 0],
        [s * 0.174, 0.205 - 0.049 * Math.abs(s), 0],
      ],
      0.034,
    )
  const drop = (pet.drop = group(face, 0.62, 0, 0.74))
  drop.name = 'sweat'
  ball(drop, water, 0, 0, 0, 0.054, 0.102, 0.042).geometry = deform(
    (x, y, z) => [x * (1 - 0.5 * y), y, z],
    24,
    18,
  )
  ball(drop, highlight, -0.018, -0.03, 0.045, 0.014, 0.019, 0.01)
  pet.extras = [alert, drop, lick, ...Object.values(pet.lips)]
  pet.hit(face, 'face')
}

// Lip opening and rounding are independent continuous channels. The upper muzzle
// stays in place while the lower lip follows the curved surface of the cheek.
export function expression(p, eyes = 'dot', mouth = 'smile', wink = 0, blink = 0, extra = {}) {
  const t = extra.time || 0,
    fy = p.config.faceY
  for (const [i, eye] of p.eyes.entries()) {
    const s = i ? 1 : -1
    for (const key in eye) eye[key].visible = key === (wink === s ? 'sleep' : eyes)
    for (const key of ['dot', 'sparkle', 'angry', 'tiny', 'side', 'heart']) {
      eye[key].scale.y = 1 - clamp(blink) * 0.88
      eye[key].position.y = (fy + 0.016) * (1 - eye[key].scale.y)
    }
    const tear = p.tears[i],
      u = (t * 1.38 + i * 0.44) % 1
    tear.visible = !!extra.tears || !!extra.pool
    if (extra.pool) {
      const x = s * (p.config.eyeGap * 0.5 + 0.083),
        y = -0.039
      tear.position.set(x, fy + y, p.depth(x, y) + 0.043)
      const k = extra.pool * (1 + 0.065 * Math.sin(6 * t))
      tear.scale.set(k * 1.12, k * 0.707, k)
    } else if (tear.visible) {
      const x = s * (p.config.eyeGap / 2 + 0.035 + u * 0.116),
        y = -0.058 - 0.371 * u * u
      tear.position.set(x, fy + y, p.depth(x, y) + 0.058)
      tear.scale.setScalar(Math.sin(Math.PI * u) ** 0.46)
    }
  }
  p.query.visible = !!extra.question
  p.query.rotation.z = -0.27 + 0.138 * Math.cos(6 * t)
  p.query.position.y = (p.white ? 1.107 : 0.738) + 0.059 * Math.cos(5 * t)
  const open = clamp(extra.open ?? ({ joy: 0.73, wide: 1, oh: 0.86, sob: 0.81 }[mouth] || 0))
  const round = clamp(extra.round ?? (mouth === 'oh' || mouth === 'sob' ? 1 : 0))
  p.alert.visible = !!extra.alert
  p.alert.position.y = 1 + 0.055 * Math.sin(t * 9)
  p.drop.visible = !!extra.sweat
  p.drop.position.y = 0.192 - 0.25 * ((t * 0.9) % 1)
  p.drop.scale.setScalar(0.9 + 0.14 * Math.cos(6 * t))
  p.lick.visible = mouth === 'tongue' && open < 0.035
  p.lick.position.y = 0.016 * Math.sin(t * 7.3)
  const style = Object.hasOwn(p.lips, mouth) ? mouth : 'smile'
  for (const [key, mesh] of Object.entries(p.lips)) mesh.visible = key === style && round < 0.54
  p.opening.visible = open > 0.035
  if (p.opening.visible) {
    const k = p.config.mouthScale
    const h = (0.032 + open * 0.127 + round * 0.035) * k
    const y = (-0.178 - h * 0.79 + round * 0.012) * k
    p.opening.position.set(0, fy + y, p.depth(0, y) + 0.031)
    p.opening.rotation.x = -Math.atan((p.depth(0, y - 0.02) - p.depth(0, y + 0.02)) / 0.04)
    p.opening.scale.set((0.143 + 0.077 * open - 0.061 * round) * k, h, 1)
  }
}
