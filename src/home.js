import { group } from './shapes'
import { bedroom } from './room'
import { outdoors } from './outdoors'
export function locations(scene, pets, camera, renderer) {
  const places = new Map()
  const buttons = [...document.querySelectorAll('[data-scene]')]
  let current
  function choose(id) {
    if (!places.has(id)) {
      const root = group(scene)
      const step = id === 'bedroom' ? bedroom(root, pets, camera) : outdoors(root, id, pets)
      places.set(id, { root, step })
    }
    current = places.get(id)
    for (const place of places.values()) place.root.visible = place === current
    renderer.shadowMap.needsUpdate = true
    document.body.dataset.place = id
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.scene === id))
  }
  for (const b of buttons) b.onclick = () => choose(b.dataset.scene)
  choose(buttons.find((b) => b.dataset.scene === location.hash.slice(1))?.dataset.scene || 'bedroom')
  const about = document.getElementById('about')
  document.getElementById('aboutButton').onclick = () => about.showModal()
  about.onclick = (e) => {
    if (e.target === about) about.close()
  }
  return (t, prop) => current.step(t, prop)
}
