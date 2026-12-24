import * as T from 'three'
import { softMaterial } from './coat'
import { v, add, group, deform, smooth } from './shapes'

export const outfits = {
  none: '原样',
  sailor: '海风水手服',
  berry: '莓果针织衫',
  garden: '园丁背带裤',
}
export const accessories = {
  none: '不佩戴',
  beret: '画家帽',
  bow: '蝴蝶结',
  daisy: '小雏菊',
  sprout: '小嫩芽',
}

const { sin, cos, PI, abs } = Math
const tau = 2 * PI

// Each detachable piece owns its materials and geometry. The same material
// follows the local tug deformation used by the fleece, even on a head tilt.
function piece(pet) {
  const root = new T.Group()
  const sphere = new T.SphereGeometry(1, 28, 20)
  function cloth(color, roughness = 0.85, metal = 0) {
    const m = softMaterial(pet.uniforms, color, roughness, metal)
    m.emissive.copy(m.color).multiplyScalar(0.222)
    return m
  }
  function oval(parent, mat, x, y, z, w, h, d) {
    const obj = add(parent, new T.Mesh(sphere, mat), x, y, z)
    obj.scale.set(w, h, d)
    return obj
  }
  function cord(parent, mat, points, r, closed = false) {
    const path = new T.CatmullRomCurve3(points, closed)
    const geometry = new T.TubeGeometry(path, Math.max(20, points.length * 2), r, 8, closed)
    return add(parent, new T.Mesh(geometry, mat))
  }
  function daisy(parent, scale) {
    const flower = group(parent)
    flower.scale.setScalar(scale)
    const cream = cloth(0xfff5ce),
      yellow = cloth(0xffb529)
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7
      const petal = oval(flower, cream, -sin(a) * 0.11, cos(a) * 0.11, 0, 0.065, 0.105, 0.04)
      petal.rotation.z = a
      petal.rotateX(0.18)
    }
    oval(flower, yellow, 0, 0, 0.046, 0.087, 0.087, 0.045)
  }
  return { root, cloth, oval, cord, daisy }
}

// A seamless, UV-mapped textile. Keep patterns in the GLB as a standard
// color map and leave the rolled seams and applique as physical geometry.
function textile(mat, motif) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1024, 192)
  if (motif === 'garden') {
    ctx.fillStyle = '#3364602c'
    for (let x = 0; x < 1024; x += 32) ctx.fillRect(x, 0, 16, 192)
    for (let y = 0; y < 192; y += 32) ctx.fillRect(0, y, 1024, 16)
  }
  ctx.strokeStyle = motif === 'berry' ? '#842d4e2b' : '#44292218'
  ctx.lineWidth = 1.45
  ctx.beginPath()
  for (let y = -3; y < 198; y += 6)
    for (let x = 0; x < 1024; x += 8) {
      ctx.moveTo(x + 1, y)
      ctx.lineTo(x + 4, y + 4)
      ctx.lineTo(x + 7, y)
    }
  ctx.stroke()
  mat.map = new T.CanvasTexture(canvas)
  mat.map.colorSpace = T.SRGBColorSpace
  mat.map.wrapS = T.RepeatWrapping
  mat.map.anisotropy = 4
}

function garment(pet, id) {
  const { root, cloth, cord, oval, daisy } = piece(pet)
  const sailor = id === 'sailor',
    garden = id === 'garden'
  const [rx, ry, rz] = pet.config.body
  const color = cloth(sailor ? 0x497abc : garden ? 0x55ada0 : 0xe97883)
  textile(color, id)
  const ivory = cloth(0xfff4d8),
    navy = cloth(0x26497a),
    mint = cloth(0x3d9285)
  const trim = sailor ? ivory : garden ? mint : cloth(0xb9445a)
  const button = cloth(0xffbc46, 0.49, 0.15)
  const top = (a) => 1.354 - 0.561 * smooth(0.67, 0.996, abs(sin(a))) - 0.048 * cos(a) ** 2
  const hem = (a) => 0.514 + 0.087 * sin(a) ** 2 + 0.28 * smooth(0.82, 1, -cos(a))
  // Match the superellipsoid used by the torso. Scooped arm holes leave
  // the shoulder, entire paw and paw pads free to bend over the fabric.
  function point(a, y, extra = 0) {
    const h = (y - 0.994) / ry
    const shape = Math.sqrt(Math.max(0, 1 - abs(h) ** 2.55))
    const margin = pet.config.fur + 0.036 + extra + 0.0035 * cos(36 * a)
    return v(
      (rx * shape * (1 - 0.082 * h) + margin) * sin(a),
      y,
      (rz * shape * (1 - 0.08 * h) + margin) * cos(a),
    )
  }
  function curve(start, end, fn, n = 24) {
    return Array.from({ length: n + 1 }, (_, i) => fn(start + ((end - start) * i) / n))
  }
  function band(material, start, end, low, high, depth = 0, steps = 112, rows = 16) {
    const geometry = new T.PlaneGeometry(1, 1, steps, rows)
    const xyz = geometry.attributes.position
    for (let i = 0; i < xyz.count; i++) {
      const u = geometry.attributes.uv.getX(i),
        t = geometry.attributes.uv.getY(i)
      const a = start + u * (end - start)
      const y = low(a) * (1 - t) + high(a) * t
      const p = point(a, y, depth + 0.009 * sin(PI * t))
      xyz.setXYZ(i, p.x, p.y, p.z)
    }
    geometry.computeVertexNormals()
    material.side = T.DoubleSide
    return add(root, new T.Mesh(geometry, material))
  }
  function piping(y, mat, width, delta = 0.006) {
    cord(root, mat, curve(-PI, PI, (a) => point(a, y(a), delta), 96).slice(0, -1), width, true)
  }
  band(garden ? ivory : color, -PI, PI, hem, top)
  piping(top, garden ? ivory : color, 0.022)
  if (sailor) {
    const lapel = (a) => top(a) - 0.093 - 0.22 * Math.exp(-abs(a) * 4)
    band(ivory, -PI, PI, lapel, top, 0.025)
    piping((a) => lapel(a) + 0.035, navy, 0.014, 0.042)
    for (const dy of [0.058, 0.113]) piping((a) => hem(a) + dy, ivory, 0.014, 0.016)
    const red = cloth(0xdf3345)
    for (const s of [-1, 1]) {
      const flap = oval(root, red, s * 0.064, 0.901, rz + 0.151, 0.055, 0.143, 0.039)
      flap.rotation.z = s * 0.45
      flap.rotation.x = 0.196
    }
    oval(root, red, 0, 1.017, rz + 0.158, 0.089, 0.078, 0.054)
  } else if (garden) {
    const bib = (a) => Math.min(top(a) - 0.047, 0.724 + 0.316 * smooth(0.87, 0.42, abs(sin(a))))
    band(color, -PI, PI, hem, bib, 0.026)
    piping(bib, mint, 0.016, 0.04)
    for (const side of [-1, 1]) {
      const a = 0.456 * side
      for (const angle of [a, PI - a])
        band(color, angle - 0.093, angle + 0.093, () => 0.979, top, 0.046, 10, 9)
      const p = point(a, 1.017, 0.076)
      const stud = group(root, ...p.toArray())
      stud.rotation.y = a
      oval(stud, button, 0, 0, 0, 0.064, 0.064, 0.024)
      for (const s of [-1, 1]) oval(stud, mint, s * 0.017, 0, 0.023, 0.009, 0.009, 0.006)
    }
    const pocket = (a) => 0.674 + 1.245 * a * a
    band(mint, -0.23, 0.23, pocket, () => 0.903, 0.066, 22, 9)
    cord(
      root,
      ivory,
      curve(-0.23, 0.23, (a) => point(a, pocket(a), 0.083)),
      0.007,
    )
    daisy(group(root, 0, 0.813, rz + 0.172), 0.408)
  } else {
    piping((a) => top(a) - 0.065, ivory, 0.026, 0.019)
    piping((a) => hem(a) + 0.088, ivory, 0.018, 0.014)
    const berry = group(root, 0, 0.901, rz + 0.115)
    const fruit = add(
      berry,
      new T.Mesh(
        deform((x, y, z) => [x * 0.149 * (1 + 0.33 * y), 0.169 * y, z * 0.055], 32, 22),
        cloth(0xc81e43),
      ),
    )
    for (const s of [-1, 0, 1]) {
      oval(fruit, mint, 0.067 * s, 0.141, 0.047, 0.038, 0.083, 0.018).rotation.z = -s * 1.03
      oval(fruit, ivory, s * 0.074, 0.034, 0.051, 0.012, 0.018, 0.008)
    }
    for (const s of [-1, 1]) oval(fruit, ivory, s * 0.041, -0.052, 0.053, 0.011, 0.017, 0.009)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 24; i++) {
        const a = (i * tau) / 24 + 0.126 * j
        const y = 0.783 + j * 0.195
        if (cos(a) > 0.945 || y > top(a) - 0.145 || y < hem(a) + 0.122) continue
        const p = point(a, y, 0.009)
        oval(root, ivory, ...p.toArray(), 0.024, 0.031, 0.024)
      }
  }
  piping(hem, trim, 0.027, garden ? 0.028 : 0)
  return root
}
function headpiece(pet, id) {
  const { root, cloth, oval, cord, daisy } = piece(pet)
  const [rx, ry, rz] = pet.config.head
  const base = group(root)
  if (id === 'beret') {
    const fabric = cloth(0xc3394c),
      band = cloth(0x8d273b)
    root.position.set(-0.158, ry - 0.009, 0.065)
    root.rotation.z = 0.196
    root.rotation.x = 0.135
    oval(base, band, 0, 0, 0, 0.485, 0.105, 0.446)
    const crown = deform((x, y, z) => [0.594 * x - 0.098 * y, 0.209 * y + 0.114, 0.53 * z], 64, 40)
    add(base, new T.Mesh(crown, fabric))
    cord(base, band, [v(-0.085, 0.287, 0), v(-0.097, 0.368, 0), v(-0.158, 0.408, 0.021)], 0.036)
    oval(base, band, -0.158, 0.408, 0.021, 0.038, 0.038, 0.038)
    daisy(group(base, 0.182, 0.106, 0.508), 0.46)
  } else if (id === 'sprout') {
    root.position.set(0, ry + 0.018, 0.032)
    const stem = cloth(0x518047)
    cord(base, stem, [v(0, 0, 0), v(-0.027, 0.134, 0), v(0.006, 0.25, 0)], 0.025)
    for (const s of [-1, 1]) {
      const leaf = group(base, 0, 0.234, 0)
      leaf.rotation.z = s * (s === 1 ? 0.401 : 0.59)
      leaf.rotation.x = 0.48
      const shape = deform((x, y, z) => [0.213 * (x + s), 0.108 * y + 0.044 * (1 - x * x), 0.066 * z], 36, 22)
      add(leaf, new T.Mesh(shape, cloth(s === 1 ? 0x98c64a : 0x70ad48)))
      cord(leaf, stem, [v(0, 0, 0.018), v(0.153 * s, 0.046, 0.065), v(0.341 * s, 0.021, 0.05)], 0.009)
    }
  } else if (id === 'bow') {
    root.position.set(0.564 * rx, 0.701 * ry, 0.59 * rz)
    root.rotation.set(-0.67, 0.542, -0.068)
    const satin = cloth(0xe94268, 0.62),
      light = cloth(0xff859c)
    for (const s of [-1, 1]) {
      const loop = deform(
        (x, y, z) => [0.147 * x + s * 0.163, y * 0.155 * (1 + 0.385 * x * s), z * 0.092 + 0.014 * x * s],
        36,
        26,
      )
      add(base, new T.Mesh(loop, satin))
      const tie = oval(base, satin, s * 0.124, -0.119, -0.009, 0.066, 0.139, 0.032)
      tie.rotation.z = s * 0.52
      cord(
        base,
        light,
        [v(s * 0.051, 0, 0.069), v(s * 0.13, 0.024, 0.092), v(s * 0.192, 0.034, 0.089)],
        0.011,
      )
    }
    oval(base, light, 0, 0, 0.064, 0.08, 0.093, 0.066)
  } else {
    root.position.set(-0.598 * rx, 0.598 * ry, 0.641 * rz)
    root.rotation.set(-0.57, -0.55, -0.143)
    const leaf = cloth(0x67ab62)
    oval(base, leaf, 0.181, 0.135, -0.035, 0.145, 0.067, 0.03).rotation.z = 0.42
    oval(base, leaf, -0.173, -0.14, -0.068, 0.071, 0.139, 0.031).rotation.z = -0.44
    daisy(base, 1.08)
    daisy(group(base, 0.239, -0.096, 0.03), 0.604)
  }
  return root
}

const slots = { outfit: [outfits, garment], accessory: [accessories, headpiece] }
function remove(node) {
  if (!node) return
  node.removeFromParent()
  const resources = new Set()
  node.traverse((o) => {
    if (o.isMesh) {
      resources.add(o.geometry)
      resources.add(o.material)
      if (o.material.map) resources.add(o.material.map)
    }
  })
  for (const r of resources) r.dispose()
}
export function wardrobe(pet) {
  const parts = {}
  const parent = { outfit: pet.body, accessory: pet.head }
  const state = { outfit: 'none', accessory: 'none' }
  pet.wear = (change = {}) => {
    for (const [slot, id] of Object.entries(change)) {
      if (!Object.hasOwn(slots, slot) || !Object.hasOwn(slots[slot][0], id))
        throw Error('Unknown wardrobe item ' + slot + ' / ' + id)
    }
    for (const [slot, id] of Object.entries(change)) {
      if (state[slot] === id) continue
      remove(parts[slot])
      parts[slot] = null
      if (id !== 'none') {
        const node = slots[slot][1](pet, id)
        node.name = slot + '_' + id
        parts[slot] = node
        parent[slot].add(node)
      }
      state[slot] = id
    }
    pet.wardrobe = Object.freeze({ ...state })
    return pet
  }
  pet.wear({ outfit: pet.config.outfit ?? 'none', accessory: pet.config.accessory ?? 'none' })
}
