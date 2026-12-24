import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { v, group, add, ball, line, pi, deform, pow } from './shapes'
import { rug } from './rug'

const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.87, ...extra })
const lightMat = (color) => new T.MeshBasicMaterial({ color })
const wood = mat(0x9c522c),
  walnut = mat(0x673217),
  pine = mat(0xcb8447),
  bronze = mat(0xc68a4d, { metalness: 0.47 })
const ivory = mat(0xffe5ad),
  brass = mat(0xe6a051, { metalness: 0.27 }),
  green = mat(0x456348)
const cube = new T.BoxGeometry()
function box(parent, m, x, y, z, w, h, d, r = 0) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 3, r) : cube
  const result = add(parent, new T.Mesh(geo, m), x, y, z)
  if (!r) result.scale.set(w, h, d)
  return result
}
function cylinder(parent, m, x, y, z, rt, rb, h) {
  return add(parent, new T.Mesh(new T.CylinderGeometry(rt, rb, h, 42), m), x, y, z)
}
let seed = 835
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
function radial() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.23, '#ffffff91')
  g.addColorStop(0.64, '#ffffff20')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
const haloMap = radial()
function halo(p, x, y, z, w, h, color, intensity) {
  const s = add(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        map: haloMap,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        color,
        opacity: intensity,
      }),
    ),
    x,
    y,
    z,
  )
  s.scale.set(w, h, 1)
  return s
}
function contact(p, x, y, z, w, d, intensity = 0.62) {
  const s = add(
    p,
    new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: haloMap,
        color: 0x321406,
        transparent: true,
        opacity: intensity,
        depthWrite: false,
      }),
    ),
    x,
    y,
    z,
  )
  s.rotation.x = -pi / 2
  return s
}
function plant(parent, x, y, z, size) {
  const pot = group(parent, x, y, z)
  pot.scale.setScalar(size)
  cylinder(pot, mat(0xb4653a), 0, 0.222, 0, 0.301, 0.221, 0.453)
  cylinder(pot, mat(0xde8957), 0, 0.422, 0, 0.343, 0.33, 0.107)
  cylinder(pot, walnut, 0, 0.476, 0, 0.299, 0.295, 0.014)
  for (let i = 0; i < 13; i++) {
    const leaf = group(pot, 0, 0.49, 0)
    leaf.rotation.y = i * 2.39
    const h = 0.58 + random() * 0.44
    line(
      leaf,
      green,
      [
        [0, 0, 0],
        [0.04, h * 0.35, 0],
        [0.18, h * 0.58, 0],
      ],
      0.012,
      false,
    )
    const blade = ball(
      leaf,
      mat([0x628144, 0x91a745, 0x54754e][i % 3]),
      0.3,
      h * 0.603,
      0,
      0.246,
      0.092,
      0.114,
    )
    blade.rotation.z = random() * 0.46 - 0.21
    leaf.rotation.z = -i * 0.06
  }
  contact(pot, 0, 0.01, 0, 1, 0.75)
}
function shelf(parent, x, z, levels) {
  const g = group(parent, x, -0.116, z)
  const w = 2.62,
    d = 0.86,
    h = levels * 0.853
  box(g, walnut, 0, h * 0.5, -0.4, w, h, 0.064)
  for (let s of [-1, 1]) box(g, wood, s * w * 0.5, h * 0.5, 0, 0.116, h, d, 0.02)
  const books = [
    0x784031, 0x45706b, 0x844128, 0x896345, 0x995138, 0x394856, 0xca8850, 0xb3a683, 0x546844,
  ].map((c) => mat(c))
  for (let j = 0; j <= levels; j++) {
    box(g, pine, 0, 0.04 + j * 0.853, 0, w + 0.22, 0.104, d + 0.08, 0.038)
    if (j === levels) break
    for (let k = 0, x = -1.17; x < 1; k++) {
      const width = 0.105 + 0.127 * random(),
        h = 0.464 + random() * 0.232
      const row = group(g, x + width / 2, 0.102 + j * 0.853 + h * 0.5, 0.055 + random() * 0.046)
      box(row, books[Math.floor(books.length * random())], 0, 0, 0, width, h, 0.514, 0.015)
      if (k % 3 !== 0) {
        for (let a of [-0.37, 0.31]) box(row, brass, 0, h * a, 0.258, width * 0.82, 0.011, 0.005)
      }
      if (k === 4) {
        x += 0.138
        row.rotation.z = -0.21
      }
      x += width + 0.012
    }
  }
  return g
}
function winterWindow(p) {
  const w = group(p, -4.07, 0, -5.68)
  box(w, wood, 0, 3.91, 0, 4.07, 5.09, 0.21, 0.057)
  box(w, lightMat(0x354160), 0, 3.92, 0.113, 3.82, 4.84, 0.036)
  const moon = lightMat(0xffdc96)
  ball(w, moon, -0.89, 3.25, 0.182, 0.312, 0.312, 0.033)
  halo(w, -0.89, 3.25, 0.21, 1.8, 1.8, 0xfed399, 0.32)
  for (let j = 0; j < 6; j++) {
    const h = 1.2 + random() * 0.66
    for (let i = 0; i < 3; i++)
      cylinder(
        w,
        lightMat(0x162935),
        -1.58 + j * 0.61,
        1.59 + i * 0.35,
        0.178,
        0.008,
        0.466 - i * 0.056,
        h * 0.54,
      ).scale.z = 0.057
  }
  for (let i = 0; i < 79; i++) {
    const r = 0.008 + 0.018 * random()
    ball(w, lightMat(0xc4daf4), -1.84 + 3.68 * random(), 1.52 + 3.4 * random(), 0.211, r, r, r)
  }
  for (let x of [-1.92, 0, 1.92]) box(w, walnut, x, 3.84, 0.27, 0.094, 4.92, 0.174)
  box(w, wood, 0, 3.62, 0.27, 3.91, 0.098, 0.19)
  box(w, pine, 0, 1.504, 0.22, 4.37, 0.162, 0.56, 0.042)
  for (let s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const drape = ball(
        w,
        mat(i % 2 ? 0xac6339 : 0xba673b),
        s * (1.61 + 0.176 * i),
        3.04,
        0.52 + 0.068 * (i % 2),
        0.232,
        2.92,
        0.228,
      )
      drape.geometry = deform(
        (x, y, z) => [x * (0.82 + 0.19 * y * y) + s * (1 - y * y) * 0.97, pow(y, 0.52), z],
        32,
        28,
      )
    }
  shelf(p, -4.021, -4.671, 2)
  plant(p, -3.35, 1.68, -4.56, 0.838)
}

function hearth(p) {
  const g = group(p, 0, -0.12, -4.42)
  const brick = [0xbf8158, 0xdda674, 0xe9b989, 0xcc9267, 0xd2926a].map((c) => mat(c))
  const block = (x, y, z, w, h, d) =>
    box(g, brick[Math.floor(random() * brick.length)], x, y, z, w, h, d, 0.051)
  box(g, mat(0x633217), 0, 1.896, -0.382, 3.82, 3.81, 0.784)
  box(g, mat(0x37150d), 0, 1.838, 0.047, 2.66, 2.33, 0.153)
  box(g, mat(0x170c0b), 0, 1.811, 0.149, 2.47, 2.184, 0.088)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 5; j++) block((j - 2) * 0.877, 0.186 + 0.358 * i, 0.453, 0.867, 0.349, 1.37)
  for (let i = 0; i < 6; i++)
    for (let s of [-1, 1]) block(1.578 * s, 0.883 + 0.365 * i, 0.155, 0.631, 0.36, 0.771)
  for (let i = 0; i < 5; i++) block((i - 2) * 0.773, 3.105, 0.159, 0.762, 0.454, 0.798)
  box(g, walnut, 0, 3.398, 0.057, 4.125, 0.196, 1.12, 0.064)
  box(g, pine, 0, 3.527, 0.078, 4.286, 0.14, 1.235, 0.039)
  box(g, wood, 0, 4.616, -0.479, 3.513, 2.12, 0.711)
  for (let s of [-1, 1]) {
    const log = cylinder(g, mat(0x58261a), s * 0.234, 0.957, 0.63, 0.167, 0.172, 1.518)
    log.rotation.z = 1.29 * s
    log.rotation.x = 0.116
    log.rotation.y = 0.295 * s
  }
  const fire = group(g, 0, 0.859, 0.521),
    flames = []
  for (let i = 0; i < 11; i++) {
    const h = 0.32 + random() * 0.49
    const jet = group(fire, (i - 5) * 0.161, 0, random() * 0.31)
    const shape = deform((x, y, z) => [x * (1 - 0.689 * y) + 0.4 * y * y, y, z], 24, 20)
    ball(jet, lightMat(0xff8f20), 0, h * 0.34, 0, 0.143, h * 0.616, 0.106).geometry = shape
    ball(jet, lightMat(0xffed93), 0, 0.12, 0.08, 0.097, h * 0.423, 0.071).geometry = shape
    flames.push(jet)
  }
  for (let i = 0; i < 18; i++)
    ball(g, lightMat(0xe64e14), random() * 1.83 - 0.9, 0.789, 0.92 + random() * 0.15, 0.058, 0.037, 0.041)
  const glint = halo(fire, 0, 0.56, 0.407, 4.4, 3.1, 0xff8e20, 0.864)
  const bright = add(g, new T.PointLight(0xff902d, 10, 6.2), 0, 1.66, 1.02)
  contact(g, 0, 0.014, 0.61, 6.6, 3, 1)
  plant(g, -1.628, 3.594, 0, 0.79)
  for (let i = 0; i < 3; i++) {
    const x = 1.725 - 0.244 * i,
      h = 0.335 + 0.15 * Math.cos(i * 3)
    cylinder(g, ivory, x, 3.602 + h * 0.5, 0.26, 0.096, 0.098, h)
    ball(g, lightMat(0xffde67), x, 3.673 + h, 0.26, 0.038, 0.091, 0.036)
    halo(g, x, 3.69 + h, 0.26, 0.61, 0.61, 0xffb15c, 0.51)
  }
  return (time) => {
    const f = 0.9 + 0.112 * Math.sin(time * 9.92) + 0.074 * Math.sin(time * 6.1)
    bright.intensity = 9.67 * f
    glint.material.opacity = 0.91 * f
    flames.forEach((jet, i) => {
      jet.scale.y =
        0.93 + 0.341 * Math.sin(time * (3 + randomFreq(i)) + i ** 2) + 0.133 * Math.sin(time * 8 + i)
      jet.rotation.z = 0.22 * Math.sin(i * 3.6 + time * 4.3)
    })
  }
}
const randomFreq = (i) => (i * 15.57) % 4.58

function bed(p) {
  const bed = group(p, 4.76, -0.116, -3.36)
  bed.rotation.y = -0.173
  const cotton = mat(0xffdea4),
    quilt = mat(0xdb6b40),
    yellow = mat(0xffc14d)
  box(bed, wood, 0, 1.483, -1.786, 4.196, 2.965, 0.382, 0.174)
  box(bed, pine, 0, 2.934, -1.777, 4.299, 0.196, 0.498, 0.091)
  box(bed, walnut, 0, 0.491, 0.104, 4.098, 0.644, 3.762, 0.12)
  box(bed, ivory, 0, 0.98, 0.123, 4.136, 0.534, 3.727, 0.26)
  box(bed, quilt, 0, 1.237, 0.749, 4.295, 0.383, 2.64, 0.18)
  box(bed, yellow, -2.015, 1.026, 0.846, 0.36, 0.988, 2.55, 0.168)
  box(bed, yellow, 0, 1.032, 2.039, 4.264, 0.964, 0.368, 0.18)
  box(bed, mat(0xf59552), 0, 1.414, 0.818, 4.352, 0.25, 2.584, 0.112)
  for (let i = 0; i < 9; i++)
    box(bed, mat(0xffac72), -0.14, 1.545, -0.12 + 0.263 * i, 3.99, 0.014, 0.034, 0.006)
  box(bed, cotton, 0, 1.51, 0.014, 4.431, 0.355, 0.51, 0.156)
  const pillow = deform(
    (x, y, z) => {
      const u = pow(x, 0.54),
        t = pow(y, 0.54)
      return [u * (1 + 0.161 * t * t), t * (1 + 0.184 * u * u), pow(z, 0.73)]
    },
    48,
    32,
  )
  for (let i = 0; i < 3; i++) {
    const m = ball(
      bed,
      [cotton, ivory, yellow][i],
      [-0.944, 0.924, -1.17][i],
      [1.87, 1.896, 1.761][i],
      i === 2 ? -0.17 : -0.934,
      i === 2 ? 0.616 : 0.887,
      i === 2 ? 0.582 : 0.698,
      0.368,
    )
    m.geometry = pillow
    m.rotation.set(-0.286, 0.09, i === 2 ? 0.18 : -0.11)
  }
  contact(bed, 0, 0.009, 0.153, 7.64, 6.874, 0.9)
  const lamp = group(p, 2.621, -0.13, -3.84)
  cylinder(lamp, walnut, 0, 0.517, 0, 0.526, 0.427, 1.034)
  cylinder(lamp, pine, 0, 1.041, 0, 0.632, 0.632, 0.14)
  cylinder(lamp, brass, 0, 1.89, 0, 0.044, 0.044, 1.642)
  cylinder(lamp, brass, 0, 1.123, 0, 0.316, 0.377, 0.073)
  cylinder(lamp, lightMat(0xffd482), 0, 2.89, 0, 0.39, 0.687, 0.738)
  for (let j of [-1, 1])
    cylinder(lamp, pine, 0, 2.89 + 0.372 * j, 0, j === 1 ? 0.4 : 0.692, j === 1 ? 0.401 : 0.7, 0.033)
  halo(lamp, 0, 2.78, 0.507, 3.2, 3.3, 0xffad4d, 0.41)
  add(lamp, new T.PointLight(0xffbd62, 11.36, 6.23), 0, 2.386, 0.48)
}

function garland(parent) {
  const p = group(parent, 0, 0, -2.8)
  const pts = Array.from({ length: 61 }, (_, i) => {
    const x = i / 5 - 6
    return [x, 3.947 + 0.013 * x * x + 0.365 * Math.cos(x * 1.164), 0]
  })
  line(p, walnut, pts, 0.014, false)
  for (let i = 0; i < pts.length; i += 3) {
    const [x, y, z] = pts[i]
    cylinder(p, brass, x, y - 0.055, 0, 0.032, 0.032, 0.112)
    ball(p, lightMat(0xffefb3), x, y - 0.148, z, 0.052, 0.082, 0.052)
    halo(p, x, y - 0.132, 0.05, 0.642, 0.641, 0xffb853, 0.681)
  }
}

function clock(p) {
  const g = group(p, 0, 4.157, -4.52)
  const disc = (m, r, z) => {
    const obj = cylinder(g, m, 0, 0, z, r, r, 0.126)
    obj.rotation.x = Math.PI * 0.5
  }
  disc(walnut, 0.574, 0)
  disc(brass, 0.531, 0.062)
  disc(ivory, 0.496, 0.077)
  for (let i = 0; i < 12; i++)
    ball(
      g,
      walnut,
      0.437 * Math.sin((i * pi) / 6),
      0.437 * Math.cos((i * pi) / 6),
      0.146,
      0.021,
      0.021,
      0.021,
    )
  line(
    g,
    walnut,
    [
      [0.265, 0.242, 0.156],
      [0, 0, 0.156],
      [-0.22, 0.094, 0.156],
    ],
    0.026,
  )
  ball(g, brass, 0, 0, 0.183, 0.055, 0.055, 0.029)
  box(g, walnut, 0, -0.503, 0, 0.823, 0.116, 0.412, 0.031)
}

function alcove(wall, i) {
  box(wall, mat(i === 1 ? 0x904f35 : 0xb97648), 0, 5.85, -7.52, 15.58, 12.121, 0.28)
  box(wall, walnut, 0, 0.035, -7.29, 15.64, 0.427, 0.28)
  box(wall, pine, 0, 1.324, -7.29, 15.64, 0.12, 0.25)
  for (let j = -6; j <= 6; j++) box(wall, wood, j * 1.18, 0.679, -7.343, 0.043, 1.179, 0.209)
  shelf(wall, 3, -6.82, 4)
  shelf(wall, -3, -6.82, 3)
  plant(wall, -3.74, 2.543, -6.8, 1.2)
  if (i === 2) {
    box(wall, walnut, 0, 2.48, -7.14, 3.48, 5.145, 0.371)
    box(wall, wood, 0, 2.368, -6.93, 3.135, 4.984, 0.1)
    for (let y of [1.212, 3.599]) box(wall, mat(0x78371a), 0, y, -6.864, 2.711, 2.046, 0.096, 0.044)
    ball(wall, brass, 1.106, 2.206, -6.686, 0.106, 0.106, 0.115)
  } else {
    box(wall, wood, 0, 2.977, -7.23, 2.974, 2.416, 0.135)
    box(wall, ivory, 0, 2.977, -7.11, 2.711, 2.136, 0.131)
    const g = group(wall, 0, 2.8, -7.01)
    ball(g, pine, 0, -0.124, 0, 0.524, 0.382, 0.11)
    for (let a of [-1.1, -0.373, 0.373, 1.1])
      ball(g, pine, Math.sin(a) * 0.74, 0.693 * Math.cos(a), 0, 0.165, 0.208, 0.09)
  }
  const light = group(wall, 0, -0.3, -3.95)
  garland(light)
}
export function bedroom(scene, pets, camera) {
  const bg = group(scene)
  const rear = group(bg),
    left = group(bg),
    right = group(bg)
  const wall = mat(0x90553a)
  box(rear, wall, 0, 6, -6.22, 15.36, 12.41, 0.34)
  box(rear, wood, 0, 0.163, -5.92, 15.311, 0.412, 0.241)
  for (let i = -15; i <= 15; i++) {
    const floor = mat([0xb57143, 0xb07041, 0xa86736, 0xbc7542][Math.floor(random() * 4)])
    box(bg, floor, 0, -0.231, i * 1.243, 32, 0.22, 1.24)
  }
  winterWindow(left)
  const fire = hearth(rear)
  clock(rear)
  bed(right)
  garland(rear)
  const walls = [1, 2, 3].map((i) => {
    const side = group(bg)
    side.rotation.y = i * pi * 0.5
    alcove(side, i)
    return side
  })
  const pile = rug(scene, pets)
  const sun = add(scene, new T.DirectionalLight(0xffdfae, 1.38), -5, 8, 1.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 0.2, far: 25 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.023
  bg.traverse((o) => {
    if (o.isMesh && o.material.isMeshStandardMaterial) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  add(scene, new T.HemisphereLight(0xffebce, 0xffac87, 0.851))
  add(scene, new T.DirectionalLight(0xffad53, 1.91), 4, 3, -4)
  add(scene, new T.PointLight(0x97c4ff, 3.93, 7.11), -4.5, 3, -3.9)
  scene.background = new T.Color(0x542718)
  return (t, prop) => {
    const axis = camera.getWorldDirection(v())
    // Hide the side of the dollhouse lying between the camera and the cast.
    rear.visible = axis.z < 0.086
    left.visible = axis.x < 0.517 && axis.z < 0.29
    right.visible = axis.x > -0.523 && axis.z < 0.18
    walls[0].visible = axis.x < 0.093
    walls[1].visible = axis.z > -0.069
    walls[2].visible = axis.x > -0.093
    fire(t)
    const warmth = 1 + 0.031 * Math.cos(t * 5.2) + 0.022 * Math.sin(t * 7.8)
    pile(warmth, prop)
    pets.forEach((p) => (p.uniforms.warmth.value = warmth))
  }
}
