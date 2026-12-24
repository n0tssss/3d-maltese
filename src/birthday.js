import * as T from 'three'
import { add, group, ball, deform, line, pi, clamp, smooth, v } from './shapes'
import { chime } from './sound'

const { sin, cos } = Math
const color = (color, roughness = 0.64) => new T.MeshStandardMaterial({ color, roughness })
function lathe(parent, mat, points) {
  const g = new T.LatheGeometry(
    points.map((p) => new T.Vector2(...p)),
    84,
  )
  return add(parent, new T.Mesh(g, mat))
}
function ring(parent, mat, y, r, tube) {
  const m = add(parent, new T.Mesh(new T.TorusGeometry(r, tube, 14, 80), mat), 0, y)
  m.rotation.x = pi / 2
}
function swirl(parent, mat, y, r, n, make) {
  for (let i = 0; i < n; i++) {
    const a = (2 * pi * i) / n
    const g = group(parent, sin(a) * r, y, cos(a) * r)
    g.rotation.y = a
    make(g, i)
  }
}
function sparkle(parent, mat, x, y, z, scale) {
  const shape = new T.Shape()
  for (let i = 0; i <= 10; i++) {
    const k = i % 2 ? 0.59 : 1,
      a = (i * pi) / 5
    shape[i ? 'lineTo' : 'moveTo'](sin(a) * k, cos(a) * k)
  }
  const g = new T.ExtrudeGeometry(shape, {
    bevelThickness: 0.13,
    bevelSize: 0.12,
    bevelSegments: 4,
    depth: 0.18,
  })
  const star = add(parent, new T.Mesh(g, mat), x, y, z)
  star.scale.setScalar(scale)
  return star
}
function partyHat(head, red, cream, gold) {
  const hat = group(head, 0.082, 0.842, 0.012)
  hat.rotation.z = -0.157
  const r = (y) => 0.32 * (1 - y / 0.655)
  lathe(hat, red, [
    [0, 0],
    [0.316, 0],
    [0.32, 0.016],
    [0.012, 0.65],
    [0, 0.65],
  ])
  for (let i = 0; i < 3; i++) {
    const y = 0.101 + i * 0.171
    lathe(hat, cream, [
      [r(y) + 0.011, y],
      [r(y + 0.063) + 0.011, y + 0.063],
    ])
  }
  swirl(hat, cream, 0.037, 0.311, 21, (g) => ball(g, cream, 0, 0, 0, 0.053, 0.054, 0.058))
  sparkle(hat, gold, 0, 0.67, 0, 0.103)
  return hat
}

function makeCake(parent, cream, red, gold) {
  const jade = color(0x70cacc),
    rose = color(0xff9f9e),
    berry = color(0xf3434b, 0.49),
    leaf = color(0x6eab6c)
  lathe(parent, jade, [
    [0, 0],
    [0.631, 0],
    [0.75, 0.052],
    [0.765, 0.088],
    [0.733, 0.105],
    [0.57, 0.079],
    [0, 0.079],
  ])
  ring(parent, cream, 0.097, 0.739, 0.012)
  lathe(parent, rose, [
    [0, 0.085],
    [0.55, 0.085],
    [0.603, 0.106],
    [0.613, 0.18],
    [0.613, 0.51],
    [0.6, 0.58],
    [0, 0.59],
  ])
  ring(parent, cream, 0.297, 0.611, 0.023)
  swirl(parent, cream, 0.123, 0.599, 35, (g) => ball(g, cream, 0, 0, 0, 0.064, 0.044, 0.057))
  const icing = lathe(parent, cream, [
    [0.6, 0.483],
    [0.62, 0.473],
    [0.635, 0.505],
    [0.635, 0.578],
    [0.624, 0.614],
    [0.583, 0.644],
    [0, 0.644],
  ])
  const pos = icing.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i))
    pos.setY(
      i,
      pos.getY(i) - smooth(0.61, 0.5, pos.getY(i)) * (0.042 + 0.034 * cos(14 * a)) * (1 + 0.36 * cos(7 * a)),
    )
  }
  icing.geometry.computeVertexNormals()
  const fruitGeometry = deform((x, y, z) => [x * (1 - 0.32 * y), y, z * (1 - 0.32 * y)], 34, 26)
  const dollop = deform(
    (x, y, z) => {
      const a = Math.atan2(x, z),
        r = (1 + 0.128 * cos(a * 6 + y * 3)) * (1 - 0.43 * y)
      return [x * r + 0.21 * y * y, y, z * r]
    },
    48,
    24,
  )
  swirl(parent, cream, 0.64, 0.479, 14, (g, i) => {
    if (i % 2) {
      ball(g, cream, 0, 0.058, 0, 0.104, 0.121, 0.104).geometry = dollop
      ball(g, gold, 0.021, 0.18, 0, 0.023, 0.023, 0.023)
    } else {
      const strawberry = group(g, 0, 0.084, 0)
      strawberry.rotation.x = 0.28
      ball(strawberry, berry, 0, 0, 0, 0.099, 0.131, 0.099).geometry = fruitGeometry
      for (let j = 0; j < 3; j++) {
        const y = j * 0.49 - 0.52
        const layer = group(strawberry, 0, y * 0.131, 0)
        layer.rotation.y = j * 0.42
        swirl(layer, gold, 0, Math.sqrt(1 - y * y) * 0.099 * (1 - 0.32 * y), 7, (h) =>
          ball(h, cream, 0, 0, 0, 0.006, 0.01, 0.006),
        )
      }
      swirl(g, leaf, 0.021, 0.076, 5, (h) => ball(h, leaf, 0, 0, 0, 0.032, 0.012, 0.062))
    }
  })
  const candle = group(parent, 0, 0.644)
  lathe(candle, cream, [
    [0, 0],
    [0.054, 0],
    [0.054, 0.43],
    [0.047, 0.438],
    [0, 0.438],
  ])
  line(
    candle,
    red,
    Array.from({ length: 70 }, (_, i) => [0.052 * cos(i * 0.303), 0.006 * i, 0.052 * sin(i * 0.303)]),
    0.013,
  )
  const wick = ball(candle, color(0x623842), 0, 0.46, 0, 0.009, 0.047, 0.009)
  wick.rotation.z = -0.18
  const flame = group(candle, 0, 0.5)
  const amber = new T.MeshBasicMaterial({ color: 0xffab32 })
  const glow = new T.MeshBasicMaterial({ color: 0xfff4aa })
  ball(flame, amber, 0, 0.081, 0, 0.067, 0.119, 0.072).geometry = fruitGeometry
  ball(flame, glow, 0, 0.062, 0.044, 0.044, 0.075, 0.046).geometry = fruitGeometry
  const src = document.createElement('canvas')
  src.width = src.height = 128
  const ctx = src.getContext('2d'),
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 63)
  gradient.addColorStop(0, '#ffb031ee')
  gradient.addColorStop(0.4, '#ffb03366')
  gradient.addColorStop(1, '#ffb13b00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const glowMap = new T.CanvasTexture(src)
  glowMap.colorSpace = T.SRGBColorSpace
  const sprite = add(
    flame,
    new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    ),
    0,
    0.1,
    0,
  )
  sprite.scale.setScalar(0.86)
  return flame
}

function confetti(scene) {
  const colors = [0xff676d, 0xffd252, 0xffa5be, 0x43c8c2, 0xfffbdf, 0x9a8ee4]
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.75 })
  const mesh = add(scene, new T.InstancedMesh(new T.PlaneGeometry(0.057, 0.116), mat, 182))
  mesh.frustumCulled = false
  for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, new T.Color(colors[i % colors.length]))
  const o = new T.Object3D()
  return (t) => {
    mesh.visible = t > 0 && t < 3.23
    if (!mesh.visible) return
    for (let i = 0; i < mesh.count; i++) {
      const r = Math.abs(sin(i * 6.13))
      const u = t - r * 0.37,
        s = i % 2 ? 1 : -1,
        h = Math.abs(sin(832 * i))
      o.position.set(
        s * (3.65 - u * (0.73 + 2.3 * r)) + 0.19 * sin(5 * u + i),
        0.67 + (5.25 + h * 2.75) * u - 3.86 * u * u,
        -0.6 + 2 * sin(i * 1.554),
      )
      o.rotation.set(6 * u + 2 * i, i + u * 4.43, i + u * 2)
      o.scale.setScalar(smooth(0, 0.16, u) * smooth(-0.33, 0.2, o.position.y) * (0.66 + r * 0.56))
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function birthday(scene, pets, camera) {
  const red = color(0xf45c68),
    cream = color(0xfff2d9),
    gold = color(0xffc343, 0.42)
  const cake = group(scene, 0, 0.01, 1.06)
  const flame = makeCake(cake, cream, red, gold)
  const hat = partyHat(pets[1].head, red, cream, gold)
  const second = partyHat(pets[0].head, color(0x65cbdc), cream, gold)
  second.position.x = -0.065
  second.rotation.z = 0.145
  const paper = confetti(scene)
  cake.position.y = 0.04
  const melody = [
    0,
    0,
    2,
    0,
    5,
    4,
    null,
    0,
    0,
    2,
    0,
    7,
    5,
    null,
    0,
    0,
    12,
    9,
    5,
    4,
    2,
    null,
    10,
    10,
    9,
    5,
    7,
    5,
  ]
  const beats = [
    0, 0.61, 1, 2, 3, 4, 5, 6, 6.61, 7, 8, 9, 10, 11, 12, 12.61, 13, 14, 15, 16, 17, 17.9, 18, 18.61, 19, 20,
    21, 22,
  ]
  return (t, at, poses) => {
    cake.visible = second.visible = hat.visible = t >= 0
    paper(t - 6.94)
    if (t < 0) return
    const k = smooth(0, 1, t) * smooth(10, 9.05, t)
    const show = smooth(0.24, 1.04, t) * smooth(9.76, 9.12, t)
    const blow = smooth(5.49, 6.36, t) * smooth(7.31, 6.92, t)
    const clap = smooth(6.95, 7.37, t) * smooth(9.33, 8.86, t)
    const swell = sin((t - 0.91) * 12) * Math.exp(-Math.max(0, t - 0.92) * 5)
    cake.scale.setScalar(show * (1 + 0.056 * swell))

    hat.scale.setScalar(smooth(0.58, 1.14, t) * smooth(9.68, 9.17, t) * (1 + 0.06 * sin(t * 10)))
    second.scale.copy(hat.scale)
    flame.scale.setScalar((1 + sin(t * 16) * 0.082) * smooth(7, 6.79, t))
    flame.rotation.z = 0.14 * sin(t * 11) + 0.89 * blow
    for (let i = 0; i < beats.length; i++)
      if (melody[i] !== null && at(0.48 + beats[i] * 0.296)) chime(72 + melody[i])
    for (let i = 0; i < 2; i++) {
      const p = poses[i],
        s = pets[i].s,
        u = t - i * 0.23
      p.action = true
      p.offset.x = -s * (k * 0.297 + blow * (i ? 0.266 : 0))
      p.offset.y = clap * Math.max(0, sin((u - 0.8) * 7)) * 0.226
      p.yaw = -s * (k * 0.136 + blow * 0.32)
      p.tilt = s * (0.092 * k * sin(u * 4) + blow * 0.096)
      p.turn = -s * (k * 0.09 + blow * 0.16)
      p.nod = k * 0.08 + blow * 0.25
      p.pitch = blow * (i ? 0.318 : 0.06)
      p.blush = 0.8 * k
      p.hand[i] = clap + (!i ? 0.27 * k : 0)
      p.hand[1 - i] = clap * 0.56
      if (blow > 0.45) {
        p.mouth = i ? 'oh' : 'smile'
        p.eyes = i ? 'sleep' : 'dot'
      } else if (k > 0.54) {
        p.eyes = clap > 0.1 || sin(t * 4.4 + i) > 0.1 ? 'laugh' : 'dot'
        p.mouth = 'joy'
      }
    }
    return { at: v(0, 1.802, 0), height: Math.max(5.13, 5.62 / camera.aspect), angle: 0.213, weight: k }
  }
}
