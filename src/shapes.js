import * as T from 'three'
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const pi = Math.PI
export function add(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
export const group = (parent, ...p) => add(parent, new T.Group(), ...p)

const ballGeometry = new T.SphereGeometry(1, 36, 24)
export function ball(parent, mat, x, y, z, w, h, d) {
  const mesh = add(parent, new T.Mesh(ballGeometry, mat), x, y, z)
  mesh.scale.set(w, h, d)
  return mesh
}

export function deform(fn, w = 72, h = 48) {
  const g = new T.SphereGeometry(1, w, h),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(p.getX(i), p.getY(i), p.getZ(i)))
  g.computeVertexNormals()
  // Merge the two sides of the longitude seam and the poles for continuous grooming.
  let n = g.attributes.normal
  for (let j = 0; j <= h; j++) {
    const i = j * (w + 1)
    const normal = v()
      .fromBufferAttribute(n, i)
      .add(v().fromBufferAttribute(n, i + w))
      .normalize()
    for (let k = 0; k <= w; k++) {
      if (j === 0 || j === h) n.setXYZ(i + k, 0, j === 0 ? 1 : -1, 0)
      else if (k === 0 || k === w) n.setXYZ(i + k, ...normal)
    }
  }
  return g
}
export const pow = (a, p) => Math.sign(a) * Math.pow(Math.abs(a), p)

export function line(parent, mat, points, r, ends = true) {
  const curve = new T.CatmullRomCurve3(points.map((p) => v(...p)))
  const g = new T.TubeGeometry(curve, Math.max(16, points.length * 4), r, 12, false)
  const mesh = add(parent, new T.Mesh(g, mat))
  if (ends) {
    for (let p of [points[0], points.at(-1)]) ball(mesh, mat, ...p, r, r, r)
  }
  return mesh
}
