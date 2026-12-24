import * as T from 'three'
import { clamp } from './shapes'
import { createActor } from './actor'
import { rockers } from './rocker'
import { ensemble } from './ensemble'
import { debugBalls } from './physics'
import { studio } from './studio'
import { gift } from './gift'
import { controls } from './controls'
import { actions } from './actions'
import { locations } from './home'
import { lens } from './lens'
const canvas = document.querySelector('canvas')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(28, 1, 0.1, 100)
function createRenderer() {
  try {
    return new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  } catch (error) {
    document.querySelector('#notice').textContent = '需要 WebGL 2 才能显示小狗。请开启浏览器图形加速后重试。'
    throw error
  }
}
const renderer = createRenderer()
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
const draw = lens(renderer, camera)
const pets = ['gold', 'white'].map((id, i) => {
  const p = createActor(id, { x: i ? 1.492 : -1.492 })

  scene.add(p.root)

  return p
})
const room = locations(scene, pets, camera, renderer)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(
    Math.min(2, Math.max(1.125, devicePixelRatio), Math.sqrt(2350000 / (innerWidth * innerHeight))),
  )
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
window.addEventListener('resize', resize)
let t = 0,
  last = performance.now()
const action = actions(scene, camera, pets, () => t)
const input = controls(canvas, camera, pets, () => t, action)
action.home = input.home
const parcel = gift(scene)
input.gift = parcel
const cast = ensemble(pets)
const debug = debugBalls(scene),
  toys = rockers(scene)
const ui = studio(pets, input, action, cast, debug)
if (location.hash === '#demo' || location.hash === '#playtime') document.body.classList.add('capture')
if (location.hash === '#playtime') action.startDemo('playtime')
if (location.hash === '#demo') action.startDemo()
function frame(now = last) {
  const dt = clamp((now - last) * 0.001, 0, 0.072)
  last = now
  t += dt
  const { poses, shot, hideGift } = action.step()
  document.body.classList.toggle('playing', !!action.current)
  const view = ui.step(dt, camera)
  input.update(t === 0 ? 1 : dt, shot || view)
  const staged = action.current || ui.chat.step(dt, camera, poses)
  const result = cast.update(dt, t, staged ? poses : null, input.pointer)
  debug.update(pets)
  toys.step(pets, result)
  parcel.step(dt, result, pets, hideGift || !!cast.current || result.some((p) => p.rocker))
  room(t, parcel.prop)
  draw(scene, input.focus)
  requestAnimationFrame(frame)
}
frame()
