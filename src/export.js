import { createActor } from './actor'
import { movements, expressions } from './characters'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

// Bake all clips on a separate actor, centred regardless of the current
// scene. Only the outfit travels from the interactive session to this rig.
export async function exportWardrobeLibrary(actor) {
  const model = createActor(actor.kind, {
    ...actor.config,
    ...actor.wardrobe,
    x: 0,
    z: 0,
    yaw: 0,
    density: 0.001,
  })
  try {
    return await exportGLB(model, { library: true, interactive: true })
  } finally {
    model.dispose()
  }
}

// Export a clean editable hierarchy. The strand renderer is specific to WebGL,
// so standard glTF viewers get velvet-like rough base meshes instead of ribbons.
export async function exportGLB(p, { library = false, interactive = false } = {}) {
  const parts = new Map()
  const velvet = new T.MeshStandardMaterial({ color: p.config.coat, roughness: 1 })
  function clone(o) {
    const result = o.isSkinnedMesh
      ? new T.SkinnedMesh(o.geometry, velvet)
      : p.skeleton.bones.includes(o) || o === p.neck
        ? new T.Bone()
        : o.isMesh
          ? new T.Mesh(o.geometry, o.material.isShaderMaterial ? velvet : o.material)
          : new T.Group()
    result.name = o.name
    parts.set(o, result)
    result.position.copy(o.position)
    result.quaternion.copy(o.quaternion)
    result.scale.copy(o.scale)
    for (const child of o.children) {
      if (child.proxy || child.name === 'fibers' || (!child.visible && child !== p.opening && !library))
        continue
      result.add(clone(child))
    }
    return result
  }
  const model = clone(p.root)
  parts.get(p.skin).bind(
    new T.Skeleton(
      p.skeleton.bones.map((bone) => parts.get(bone)),
      p.skeleton.boneInverses,
    ),
    new T.Matrix4(),
  )
  // Keep the source credit with standalone GLBs, including dressed exports.
  model.userData.attribution = {
    characters: '线条小狗 Maltese — 马尔济斯与小金毛',
    creator: 'Moonlab Studio (@moonlab_studio)',
    source: 'https://linktr.ee/moonlab_studio',
    notice: 'Unofficial fan model. The MIT code license does not cover the characters or this model.',
  }
  model.userData.wardrobe = { ...p.wardrobe }
  model.userData.colliders = p.colliders.balls.map((b) => ({
    part: b.part,
    joint: b.node.name,
    offset: b.local.toArray(),
    radius: b.base,
    solid: b.solid,
  }))
  model.position.set(0, 1.46, 0)
  model.quaternion.identity()
  model.scale.setScalar(1)
  const jaw = model.getObjectByName('jaw')
  const jawScale = new T.Vector3(0.21, 0.132, 1)
  if (!p.opening.visible) {
    jaw.position.set(0, p.config.faceY - 0.263, p.depth(0, -0.263) + 0.018)
    jaw.rotation.x = 0.336
    jaw.scale.setScalar(0.001)
  }
  const rotation = (name, times, angles) =>
    new T.QuaternionKeyframeTrack(
      name + '.quaternion',
      times,
      angles.flatMap(([x, y, z]) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')).toArray()),
    )
  const animations = [
    new T.AnimationClip('Nod', -1, [
      rotation(
        'neck',
        [0, 0.31, 0.62, 0.93, 1.24],
        [
          [0, 0, 0],
          [0.23, 0, 0],
          [-0.069, 0, 0],
          [0.206, 0, 0],
          [0, 0, 0],
        ],
      ),
    ]),
    new T.AnimationClip('Bark', -1, [
      new T.VectorKeyframeTrack(
        'jaw.scale',
        [0, 0.032, 0.078, 0.14, 0.217, 0.251, 0.32, 0.377, 0.421],
        [0.001, 0.95, 1, 0.001, 0.001, 0.94, 1, 0.43, 0.001].flatMap((n) => [
          jawScale.x * n,
          jawScale.y * n,
          n,
        ]),
      ),
    ]),
  ]
  // A local snapshot needs the same shoulder and forearm tracks as the
  // library. Sample an isolated actor so exporting never moves the live dog.
  {
    if (!library) p = createActor(p.kind, { ...p.config, ...p.wardrobe, x: 0, z: 0, density: 0.001, yaw: 0 })
    const alternatives = library
      ? [...p.eyes.flatMap((o) => Object.values(o)), p.query, ...p.tears, ...p.extras, p.opening]
      : []
    for (const node of alternatives) if (!node.visible) parts.get(node).scale.setScalar(0.001)
    const joints = Object.values(p.joints)
    const clips = !library
      ? [['wave', movements.wave[1], false]]
      : [
          ...Object.entries(movements)
            .filter(([k]) => !['idle', 'bow'].includes(k))
            .map(([key, [, length]]) => [key, Number.isFinite(length) ? length : 3.5, false]),
          ...Object.keys(expressions)
            .filter((k) => k !== 'smile')
            .map((key) => [key, 2.5, true]),
        ]
    for (const [key, duration, isFace] of clips) {
      if (interactive && animations.length % 8 === 0) await new Promise((resolve) => setTimeout(resolve, 0))
      p.play('idle').setExpression('smile')
      for (let i = 0; i < 42; i++) p.update(1 / 24)
      if (isFace) p.setExpression(key)
      else p.play(key)
      const frames = Math.ceil(duration * 24)
      const times = [],
        tracks = new Map()
      function sample(node, type, array) {
        const id = node.name + '.' + type
        if (!tracks.has(id)) tracks.set(id, [])
        tracks.get(id).push(...array)
      }
      for (let i = 0; i <= frames; i++) {
        times.push((i * duration) / frames)
        p.update(i === 0 ? 0 : duration / frames)
        for (const node of joints) {
          sample(node, 'position', node.position.toArray())
          sample(node, 'quaternion', node.quaternion.toArray())
          sample(node, 'scale', node.scale.toArray())
        }
        for (const node of alternatives) {
          sample(node, 'scale', node.visible ? node.scale.toArray() : [0.001, 0.001, 0.001])
          if (node === p.opening || node === p.query || p.extras.includes(node) || p.tears.includes(node)) {
            sample(node, 'position', node.position.toArray())
            sample(node, 'quaternion', node.quaternion.toArray())
          }
        }
      }
      const curves = []
      for (const [path, data] of tracks) {
        const width = path.endsWith('quaternion') ? 4 : 3
        const node = model.getObjectByName(path.split('.')[0])
        const rest = node[path.split('.')[1]].toArray()
        if (!data.some((v, i) => Math.abs(v - rest[i % width]) > 0.00001)) continue
        const Type = path.endsWith('quaternion') ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack
        curves.push(new Type(path, times, data))
      }
      animations.push(new T.AnimationClip(key === 'wave' ? 'Wave' : key, duration, curves).optimize())
    }
    if (!library) p.dispose()
  }
  return new GLTFExporter().parseAsync(model, { binary: true, trs: true, animations, onlyVisible: true })
}
