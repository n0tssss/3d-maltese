import * as T from 'three'
import { ball, line, group } from './shapes'
// A toy duck, hinged at the axle below the saddle. The curved runners
// rotate about their centres so the contact point rolls along the floor.
function duck(parent) {
  const main = group(parent)
  const mat = (color) => new T.MeshStandardMaterial({ color, roughness: 0.58 })
  const mint = mat(0x55b6a8),
    aqua = mat(0x98e4c1),
    maple = mat(0xe3a969),
    cream = mat(0xffefca)
  const yellow = mat(0xffc349),
    red = mat(0xf06e48),
    black = mat(0x392520)
  ball(main, mint, 0, -0.339, 0.049, 0.785, 0.198, 0.922)
  ball(main, cream, 0, -0.255, 0.012, 0.744, 0.166, 0.861)
  ball(main, mint, 0, 0.051, 0.832, 0.29, 0.465, 0.237)
  ball(main, yellow, 0, 0.493, 0.951, 0.398, 0.365, 0.327)
  ball(main, red, 0, 0.405, 1.248, 0.205, 0.085, 0.172)
  for (const s of [-1, 1]) {
    ball(main, black, 0.211 * s, 0.521, 1.217, 0.034, 0.039, 0.026)
    ball(main, red, 0.283 * s, 0.456, 1.174, 0.043, 0.025, 0.029)
    line(
      main,
      maple,
      [
        [s * 0.24, 0.463, 0.836],
        [s * 0.699, 0.463, 0.836],
      ],
      0.076,
    )
    ball(main, mint, s * 0.725, 0.463, 0.836, 0.102, 0.109, 0.106)
    for (const z of [-0.46, 0.43])
      line(
        main,
        mint,
        [
          [s * 0.625, -0.48, z],
          [s * 0.625, -0.61, z],
        ],
        0.062,
      )
    const rail = Array.from({ length: 13 }, (_, i) => {
      const z = (i - 6) * 0.21
      return [s * 0.625, -0.684 + 0.188 * z * z, z]
    })
    line(main, maple, rail, 0.087)
    for (const z of [-1.232, 1.232]) ball(main, red, 0.625 * s, -0.403, z, 0.103, 0.103, 0.103)
    ball(main, aqua, s * 0.704, -0.3, 0.054, 0.102, 0.139, 0.45)
    ball(main, cream, s * 0.796, -0.3, 0.054, 0.022, 0.064, 0.064)
  }
  return main
}
export function rockers(scene) {
  const toys = new Map()
  return {
    step(pets, poses) {
      for (const [pet, toy] of toys) toy.visible = false
      for (const [i, p] of pets.entries()) {
        const amount = poses[i].rocker
        if (!amount || p.grab) continue
        if (!toys.has(p)) toys.set(p, duck(scene))
        const toy = toys.get(p)
        toy.visible = true
        toy.scale.setScalar(amount)
        toy.position.copy(p.root.position)
        toy.position.y = 0.785 * amount
        toy.position.z -= 0.146 * poses[i].rockAngle
        toy.quaternion.setFromEuler(new T.Euler(p.root.rotation.x, p.root.rotation.y, 0, 'YXZ'))
      }
    },
    dispose() {
      for (const toy of toys.values()) {
        toy.removeFromParent()
        toy.traverse((o) => {
          o.material?.dispose()
          o.geometry?.dispose()
        })
      }
      toys.clear()
    },
  }
}
