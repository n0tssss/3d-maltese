import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { v, add, group, line, ball, smooth, clamp } from './shapes'
export function gift(scene) {
  const wrap = new T.MeshStandardMaterial({ color: 0xff6b81, emissive: 0x741025, roughness: 0.78 })
  const ribbon = new T.MeshStandardMaterial({ color: 0x9bf3ef, emissive: 0x184543, roughness: 0.45 })
  const dots = new T.MeshStandardMaterial({ color: 0xffeabf, emissive: 0x77452b })
  const box = group(scene)
  box.name = 'present'
  const base = add(box, new T.Mesh(new RoundedBoxGeometry(0.774, 0.622, 0.774, 3, 0.032), wrap), 0, 0.313, 0)
  const lid = add(box, new T.Mesh(new RoundedBoxGeometry(0.812, 0.14, 0.812, 3, 0.032), wrap), 0, 0.65, 0)
  for (let i = 0; i < 4; i++) {
    const face = group(box)
    face.rotation.y = Math.PI * 0.5 * i
    for (let x of [-1, 1])
      for (let y of [-1, 1]) ball(face, dots, x * 0.206, 0.302 + 0.149 * y, 0.386, 0.085, 0.085, 0.006)
    add(face, new T.Mesh(new RoundedBoxGeometry(0.086, 0.637, 0.014, 1, 0.006), ribbon), 0, 0.319, 0.388)
    add(face, new T.Mesh(new RoundedBoxGeometry(0.084, 0.144, 0.014, 1, 0.005), ribbon), 0, 0.65, 0.407)
  }
  for (let s of [-1, 1]) {
    const k = group(box)
    k.rotation.y = s === 1 ? Math.PI / 2 : 0
    add(k, new T.Mesh(new RoundedBoxGeometry(0.087, 0.013, 0.818, 1, 0.005), ribbon), 0, 0.722, 0)
    line(
      box,
      ribbon,
      [
        [0, 0.758, 0],
        [s * 0.125, 0.896, 0],
        [s * 0.254, 0.874, -0.027],
        [s * 0.233, 0.799, -0.066],
        [0, 0.746, 0],
      ],
      0.028,
    )
    line(
      box,
      ribbon,
      [
        [0, 0.769, 0],
        [s * 0.095, 0.759, 0.097],
        [s * 0.238, 0.749, 0.179],
      ],
      0.024,
    )
  }
  ball(box, ribbon, 0, 0.78, 0, 0.073, 0.057, 0.063)
  box.position.set(0, 0.01, 1.015)
  const prop = v(0, 1.01, 1)
  return {
    box,
    targets: [base, lid],
    prop,
    step(dt, poses, pets, hide) {
      const index = poses.findIndex((p) => p.gift > 0),
        amount = index < 0 ? 0 : poses[index].gift
      const to = v(0, 0.01, 1.015)
      if (index !== -1) to.lerp(pets[index].root.localToWorld(v(0, -1.132, 0.851)), amount)
      box.position.lerp(to, 1 - Math.exp(-16 * dt))
      box.rotation.y = -0.234 * (1 - amount) + (index < 0 ? 0 : pets[index].root.rotation.y) * amount
      box.rotation.z = (index < 0 ? 0 : pets[index].root.rotation.z) * amount
      box.scale.setScalar(hide ? 0 : 0.94)
      box.visible = !hide
      prop.set(box.position.x, box.position.z, hide ? 0 : 1 - amount * 0.73)
    },
  }
}
