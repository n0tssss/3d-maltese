import { createWorld, type Motion } from 'maltese-and-goldie'
import { createActor, accessories, outfits, type Outfit } from 'maltese-and-goldie/core'
const key: Motion = { name: 'demo', duration: 2, keyframes: [{ time: 0, rightArm: 30, expression: 'happy' }] }
const actor = createActor('white', { eyeGap: 0.61, outfit: 'garden', accessory: 'bow' })
const garment: Outfit = 'sailor'
actor.wear({ outfit: garment }).wear({ accessory: 'beret' })
console.log(outfits[actor.wardrobe.outfit], accessories[actor.wardrobe.accessory])
actor.play('walk').layer({ rightArm: 52 }).setExpression('watery')
actor.loadMotion(key).then((name) => actor.play(name))
const world = createWorld('#app', { manual: true })
const gold = world.add('gold')
const white = world.add('white')
white.on('collision', (event) => console.log(event.part))
white.highFive(gold).then(() => gold.bark('hello'))
world.step(1 / 60)
