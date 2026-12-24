import * as T from 'three'
import { smooth, clamp } from './shapes'

// Sample a smooth union once in a spread pose. Surface nets share one vertex
// per crossing cell, including where the cheeks, shoulders and hips meet.
function surface(field, extent, height, floor = -0.16) {
  const step = 0.04,
    n = Math.ceil(extent / step) * 2 + 1,
    m = Math.ceil(height / step) + 1
  const strides = [1, n, n * m],
    offsets = [0, 1, n, n + 1, n * m, n * m + 1, n * m + n, n * m + n + 1]
  const d = new Float32Array(n * m * n),
    ids = new Int32Array(d.length)
  const start = (-(n - 1) * step) / 2
  let k = 0
  for (let z = 0; z < n; z++)
    for (let y = 0; y < m; y++)
      for (let x = 0; x < n; x++) d[k++] = field(start + x * step, y * step + floor, start + z * step)
  const vertices = [],
    triangles = []
  for (let z = 0; z < n - 1; z++)
    for (let y = 0; y < m - 1; y++)
      for (let x = 0; x < n - 1; x++) {
        const i = x + n * (y + m * z),
          inside = d[i] < 0
        let j = 1
        while (j < 8 && d[i + offsets[j]] < 0 === inside) j++
        if (j === 8) continue
        let a = 0,
          b = 0,
          c = 0,
          count = 0
        for (let corner = 0; corner < 7; corner++)
          for (let axis = 0; axis < 3; axis++) {
            if (corner & (1 << axis)) continue
            const from = i + offsets[corner],
              da = d[from],
              db = d[from + strides[axis]]
            if (da < 0 === db < 0) continue
            const t = da / (da - db)
            a += (corner & 1) + (axis === 0 ? t : 0)
            b += ((corner >> 1) & 1) + (axis === 1 ? t : 0)
            c += (corner >> 2) + (axis === 2 ? t : 0)
            count++
          }
        ids[i] = vertices.length / 3
        vertices.push(
          start + (x + a / count) * step,
          (y + b / count) * step + floor,
          start + (z + c / count) * step,
        )
        for (let axis = 0; axis < 3; axis++) {
          if (d[i + strides[axis]] < 0 === inside) continue
          const u = strides[(axis + 1) % 3],
            v = strides[(axis + 2) % 3]
          const A = ids[i],
            B = ids[i - u],
            C = ids[i - u - v],
            D = ids[i - v]
          if (inside) triangles.push(A, B, C, A, C, D)
          else triangles.push(A, D, C, A, C, B)
        }
      }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}
function union(a, b, r) {
  return Math.min(a, b) - Math.max(0, r - Math.abs(a - b)) ** 2 / (4 * r)
}
// Short brush tail. The two corners share a flared base and form a
// shallow notch, with most of the volume close to the rump.
export function forkedTail() {
  const g = surface(
    (x, y, z) => {
      x *= 0.32
      y = y * 0.32 - 0.16
      z = z * 0.32 - 0.18
      const t = clamp(-z / 0.34)
      const radial = Math.hypot(x / 0.88, (y - 0.125 * t) / (0.87 + 0.36 * t))
      const notch = 0.057 * Math.exp(-(((y - 0.125) / 0.067) ** 2))
      const tip = 0.369 - notch
      const end = Math.max(0, -z - tip + 0.048)
      const root = Math.max(0, z + 0.026)
      return Math.hypot(radial, end * 2.3, root) - (0.102 + 0.04 * t * t)
    },
    0.91,
    1.86,
  )
  return g.scale(0.32, 0.32, 0.32).translate(0, -0.16, -0.18)
}
export const shoulderY = 1.022
export const shoulderX = 0.692
export const hipX = 0.458
// Extra length in the bind pose provides enough surface to unfold a
// seated thigh or bent elbow without pulling vertices out of the belly.
export const legDrop = 0.135
export const armExtension = 0.148
export const bindAngle = 1.06
export function headProfile(t, white) {
  // Round crown, broad low cheeks, and a flatter chin on the white pup.
  const cheek = Math.exp(-(((t + 0.478) / 0.39) ** 2))
  return (
    1 -
    (white ? 0.066 : 0.105) * t +
    (white ? 0.225 : 0) * Math.max(0, t) ** 2 +
    (white ? 0.048 : 0.068) * cheek +
    (white ? 0.2 : 0.12) * t * t +
    (white ? 0.544 : 0.295) * Math.max(0, -t) ** 5
  )
}
export function muzzle(t) {
  return 1 - 0.094 * t + 0.047 * Math.exp(-((t + 0.236) ** 2) * 15)
}
export function skinRig(pet) {
  const { config: c, white } = pet
  const [rx, ry, rz] = c.head,
    [bx, by, bz] = c.body
  const angle = bindAngle,
    co = Math.cos(angle),
    sn = Math.sin(angle)
  const ax = shoulderX,
    ay = shoulderY,
    az = 0.145
  function field(x, y, z) {
    x = Math.abs(x)
    const t = (y - c.headY) / ry
    const head =
      t < -1.5
        ? 1
        : ry * (Math.sqrt((x / (rx * headProfile(t, white))) ** 2 + t * t + (z / (rz * muzzle(t))) ** 2) - 1)
    if (y > 1.94) return head
    const h = (y - 0.994) / by
    const body =
      by *
      (Math.sqrt(
        (x / bx) ** 2 / (1 - 0.082 * h) ** 2 + Math.abs(h) ** 2.55 + (z / bz) ** 2 / (1 - 0.08 * h) ** 2,
      ) -
        1)
    const ly = (y - 0.553 + legDrop) / c.feet
    const leg =
      0.32 *
      (Math.sqrt(
        Math.abs((x - hipX) / (0.312 * c.feet)) ** 2.24 +
          Math.abs((ly + 0.084) / 0.439) ** 3.15 +
          Math.abs(((z - 0.084) / c.feet - 0.021 + 0.086 * ly) / 0.339) ** 2.26,
      ) -
        1)
    const u = ((x - ax - armExtension) * co + (y - ay) * sn) / c.arms
    const v = ((y - ay) * co - (x - ax - armExtension) * sn) / c.arms
    const along = clamp((0.43 * u - v) / 0.424, -armExtension / (0.39 * c.arms))
    const arm =
      c.arms *
      (Math.sqrt(
        (u - 0.191 * along) ** 2 + (v + 0.341 * along) ** 2 + ((z - az) / c.arms - 0.037 * along) ** 2,
      ) -
        (0.198 + 0.016 * (1 - smooth(0.25, 1, along))))
    return union(union(union(body, leg, 0.189), arm, 0.195), head, 0.127)
  }
  const g = surface(
    field,
    Math.max(1.52, 1.1 + rx * 0.5, 1.22 + 0.59 * c.arms, rz + 0.35),
    c.headY + ry + 0.4 + legDrop,
    -0.16 - legDrop,
  )
  const indices = [],
    weights = [],
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)),
      y = p.getY(i),
      side = Number(p.getX(i) > 0)
    // The outstretched paw and chin share a band of heights. Localize
    // the neck blend to the underside of the skull, away from the hand.
    const outboard = smooth(0.35, 0.775, x)
    const head = smooth(c.headY - ry - 0.142 + 0.238 * outboard, c.headY - ry + 0.285 + 0.054 * outboard, y)
    // Shoulder and wrist overlap through the middle third. The neck and
    // haunch have disjoint influence regions so they share one attribute slot.
    const arm =
      smooth(0.661, 0.952, x - 0.37 * (p.getZ(i) - az) ** 2) *
      smooth(0.612, 0.847, y) *
      (1 - smooth(1.223, 1.363, y)) *
      (1 - head)
    const wrist = smooth(1.029, 1.211, x)
    const elbow = smooth(0.832, 1.043, x)
    const leg =
      smooth(0.762, 0.235, y - 0.173 * p.getZ(i)) *
      smooth(0.026, 0.146 + 0.25 * smooth(0.024, 0.255, y), x) *
      (1 - head - arm)
    // The middle of the sleeve is below the skull and outside the hips.
    // Reuse their slot to stay within glTF's four weights per vertex.
    const mid = head + leg > 0 ? 0 : arm * (1 - wrist) * elbow
    indices.push(0, mid > 0 ? 8 + side : head > 0 ? 1 : 4 + side, 2 + side, 6 + side)
    weights.push(1 - head - arm - leg, head + leg + mid, arm * wrist, arm * (1 - wrist) - mid)
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  g.headY = c.headY
  const bones = [pet.body, pet.head, ...pet.arms, ...pet.legs, ...pet.shoulders, ...pet.forearms]
  const bind = bones.map((bone, i) => {
    const mat = new T.Matrix4()
    if (i === 1) mat.makeTranslation(0, c.headY, 0)
    if (i >= 2)
      mat.makeRotationZ(i >= 8 || i === 4 || i === 5 ? 0 : i % 2 ? angle : -angle).setPosition(bone.position)
    if (i === 4 || i === 5) mat.elements[13] -= legDrop
    if (i === 2 || i === 3) mat.elements[12] += (i === 2 ? -1 : 1) * armExtension
    return mat.invert()
  })
  pet.skeleton = new T.Skeleton(bones, bind)
  return g
}
