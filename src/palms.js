import { Euler, Quaternion, Vector3 } from 'three'
import { clamp, smooth } from './shapes'

const half = Math.PI / 2
const frame = (yaw, pitch = 0, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))

// A palm has two independent constraints. Local +Z is the contact normal,
// and +Y runs from the metacarpal cushion to the middle toe. Matching only
// the normal leaves an uncontrolled half turn around the wrist.
function contact(p, pose, side, aim, other, center) {
  if (aim.face) {
    return frame(-side * (Math.PI - 0.34), 0.025, -side * 0.12).premultiply(p.neck.quaternion)
  }
  switch (aim.palm) {
    case 'meet':
      // Both dogs face slightly into the pair. Compensate for that yaw
      // so the planes of contact match even if the leader is swapped.
      return frame(side * half).premultiply(p.root.quaternion.clone().invert())
    case 'hold':
      return frame(side * half, 0, side * 0.76).premultiply(p.root.quaternion.clone().invert())
    case 'together':
      return frame(-side * half)
    case 'hug':
    case 'pat': {
      // Aim at the actual companion, including a shorter seated head.
      const head = aim.palm === 'pat'
      if (!other?.root) return frame(head ? side * half : -side * half)
      const target = (head ? other.uniforms.headCenter.value.clone() : new Vector3(0, 1, 0))
        .add(other.body.position)
        .multiply(other.root.scale)
        .applyQuaternion(other.root.quaternion)
        .add(other.root.position)
        .sub(p.root.position)
        .applyQuaternion(p.root.quaternion.clone().invert())
        .divide(p.root.scale)
        .sub(p.body.position)
        .sub(center)
        .normalize()
      return frame(
        Math.atan2(target.x, target.z),
        -Math.asin(clamp(target.y, -1, 1)),
        head ? 0 : -side * 0.27,
      )
    }
    case 'chest':
      return frame(-side * 2.96, 0.015, -side * 0.86)
    case 'ear':
      return frame(-side * 1.81, 0.125)
    case 'cuddle':
      return frame(-side * 1.78, 0.08, -side * 0.39)
    case 'kiss':
      return frame(-side * (2.8 - 2.64 * pose.releaseKiss), -0.68 * pose.releaseKiss)
    case 'show':
      return frame(side * 0.072, -0.02, -side * clamp((Math.abs(aim.x) - 0.78) * 0.73, -0.39, 0.38))
    case 'down':
      return frame(0, 1.47)
    default:
      // A raised paw may show its pads. Lowered paws rest on the belly
      // or point down, with the back of the paw facing the viewer.
      if (aim.y > 1.57) return frame(-side * 1.71, -0.09)
      if (Math.abs(aim.x) < 0.61) return frame(-side * 2.4, 0.35)
      return frame(side * 1.08, 1.27)
  }
}

export function orientPalm(p, pose, i, side, previousArm, aim, raised, knee, dt, other, center) {
  const node = p.palms[i]
  const bodyFrame = previousArm.clone().multiply(node.quaternion)
  const idle = frame(-side * 0.29, 1.71)
  const lift = smooth(0.25, 0.96, raised + (pose.reach || 0) * 0.46)
  idle.slerp(frame(0.102 * side, 0, -side * 0.22), lift)
  if (pose.gift) idle.slerp(frame(-side * half), clamp(pose.gift))
  if (knee > 0) idle.slerp(frame(-side * 0.73, 1.27), clamp(knee))
  if (aim?.mix) idle.slerp(contact(p, pose, side, aim, other, center), clamp(aim.mix))
  const angle = bodyFrame.angleTo(idle)
  bodyFrame.rotateTowards(idle, Math.min(11.5 * dt, angle * (1 - Math.exp(-18 * dt))))
  p.uniforms.palmNormals.value[i].set(0, 0, 1).applyQuaternion(bodyFrame)
  node.quaternion.copy(p.arms[i].quaternion).invert().multiply(bodyFrame).normalize()
}
