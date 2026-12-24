const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const url = (file) => pathToFileURL(resolve(file)).href
;(async () => {
  const b = await chromium.launch({
    channel: process.env.CHANNEL || 'msedge',
    headless: true,
    args: ['--ignore-gpu-blocklist'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1350, height: 830 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    p.setDefaultTimeout(8000)
    const click = (s) => p.locator(s).click()
    const parsed = JSON.parse(await fs.readFile('motions/hello.json', 'utf8'))
    const twin = { tracks: { white: parsed, gold: { ...parsed, name: '回礼', base: 'bow' } } }
    await p.setViewportSize({ width: 375, height: 810 })
    await p.goto(url('examples/embed.html'))
    await p.evaluate(() => {
      const el = document.querySelector('maltese-pet')
      el.setAttribute('outfit', 'garden')
      el.setAttribute('accessory', 'sprout')
      if (!el.world.pets.every((p) => p.wardrobe.outfit === 'garden' && p.wardrobe.accessory === 'sprout'))
        throw Error('element outfit')
      el.removeAttribute('accessory')
      if (!el.world.pets.every((p) => p.wardrobe.accessory === 'none')) throw Error('remove accessory')
      el.world.pets[1].wear({ outfit: 'sailor', accessory: 'bow' })
    })
    await click('#hug')
    assert.equal(await p.evaluate(() => document.querySelector('maltese-pet').world.cast.current), 'hug')
    const result = await p.evaluate(async (json) => {
      const element = document.querySelector('maltese-pet'),
        world = element.world,
        [gold, white] = world.pets
      const first = white.bark('howl')
      const second = white.bark('hello')
      const reply = gold.bark('ask')
      const calls = await Promise.all([first, second, reply])
      if (calls.join() !== 'interrupted,finished,finished' || white.voice || gold.voice)
        throw Error('bark lifecycle')
      await world.playTracks(json)
      const name = white.clip
      const ctx = new AudioContext()
      await ctx.resume()
      const input = ctx.createMediaStreamDestination(),
        osc = ctx.createOscillator()
      osc.connect(input)
      osc.start()
      let peak = 0
      white.on('volume', (e) => (peak = Math.max(peak, e.open)))
      await world.microphone(white, input.stream)
      await new Promise((r) => setTimeout(r, 530))
      world.stopMic()
      osc.stop()
      input.stream.getTracks().forEach((t) => t.stop())
      await ctx.close()
      const move = await gold.walkTo({ x: -1.62, z: 0 })
      const status = await white.act('wave', { speed: 4 })
      const old = world.canvas
      element.remove()
      return [name, peak, move, status, old.isConnected, world.pets.length]
    }, twin)
    assert.equal(result[0], parsed.name)
    assert(result[1] > 0.1)
    assert.deepEqual(result.slice(2), ['finished', 'finished', false, 0])
    await p.goto(url('examples/obs.html'))
    await p.keyboard.press('4')
    await p.goto(url('examples/dialogue.html'))
    await click('#run')
    await p.waitForFunction(() => document.getElementById('caption').textContent.length > 0)
    await click('#stop')
    assert.deepEqual(errors, [])
    console.log(
      'Passed motion JSON, mobile, clothing, component lifecycle, three examples and synthetic audio stream',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
