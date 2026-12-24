const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')

function verifyModel(b, clips) {
  assert.equal(b.toString('ascii', 0, 4), 'glTF')
  const gltf = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
  const credit = gltf.nodes.find((o) => o.extras?.wardrobe)?.extras.attribution
  assert.equal(credit?.source, 'https://linktr.ee/moonlab_studio')
  assert.match(credit.creator, /Moonlab Studio/)
  assert.match(credit.notice, /Unofficial fan model/)
  const names = gltf.nodes.map((o) => o.name)
  for (const name of [
    'jaw',
    'leftEar',
    'rightEar',
    'rightArm',
    'leftPalm',
    'rightPalm',
    'leftLeg',
    'neck',
    'head',
  ])
    assert(names.includes(name), name)
  assert.equal(gltf.skins.length, 1)
  const rig = gltf.skins[0].joints.map((i) => names[i])
  for (const node of [
    'head',
    'body',
    'leftArm',
    'rightArm',
    'leftLeg',
    'rightLeg',
    'leftShoulder',
    'rightShoulder',
    'leftForearm',
    'rightForearm',
  ])
    assert(rig.includes(node))
  assert.equal(gltf.animations.length, clips)
  const wave = gltf.animations.find((a) => a.name === 'Wave')
  assert(wave.channels.some((c) => names[c.target.node]?.endsWith('Palm') && c.target.path === 'rotation'))
  assert(gltf.animations.some((a) => a.name === 'Bark'))
  for (const animation of gltf.animations) {
    const paths = animation.channels.map((c) => c.target.node + '/' + c.target.path)
    assert.equal(new Set(paths).size, paths.length)
  }
}
async function test() {
  for (const kind of ['white', 'gold']) verifyModel(await fs.readFile('models/' + kind + '.glb'), 100)
  const b = await chromium.launch({
    channel: process.env.CHANNEL || 'msedge',
    headless: true,
    args: ['--ignore-gpu-blocklist'],
  })
  try {
    const page = await b.newPage({ viewport: { width: 1080, height: 630 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('Network: ' + r.url())
    })
    await page.addInitScript(() => {
      window.samples = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        const data = this.buffer.getChannelData(0)
        window.samples.push({ length: data.length, energy: data.reduce((n, x) => n + x * x, 0) })
        return start.apply(this, args)
      }
      window.requestAnimationFrame = (f) => {
        window.tick = f
        return 1
      }
      window.simulate = (seconds) => {
        if (!window.simTime) window.simTime = performance.now()
        const n = Math.ceil(seconds * 20)
        for (let i = 0; i < n; i++) window.tick((window.simTime += 50))
        const cv = document.createElement('canvas')
        cv.width = 320
        cv.height = 180
        const ctx = cv.getContext('2d')
        ctx.drawImage(document.querySelector('canvas'), 0, 0, 320, 180)
        const pixels = ctx.getImageData(0, 0, 320, 180).data
        let collar = [],
          white = [],
          eyes = [[], []],
          black = 0
        for (let i = 0; i < pixels.length; i += 4) {
          let x = (i / 4) % 320,
            y = (i / 1280) | 0
          const [r, g, b] = pixels.subarray(i, i + 3)
          if (x > 44 && x < 135 && r > 88 && g < 34 && b < 38 && r > g * 4) collar.push(y)
          if (b > 187 && r > 223 && g > 208 && y > 40) white.push(x)
          if (r < 46 && g < 37 && b < 35 && y > 52 && x > 50 && x < 270) {
            black++
            if (y < 105 && Math.abs(x - 160) > 11) eyes[Number(x > 160)].push(x)
          }
        }
        const mean = (x) => x.reduce((s, a) => a + s, 0) / x.length
        return { eyes: eyes.map(mean), redY: mean(collar), whiteX: mean(white), white: white.length, black }
      }
    })
    await page.goto(pathToFileURL(resolve('index.html')).href)
    const frame = (sec) => page.evaluate((x) => window.simulate(x), sec)
    const key = (k) => page.keyboard.press(k)
    const click = (selector) => page.evaluate((s) => document.querySelector(s).click(), selector)
    const initial = await frame(0.18)
    assert(initial.white > 5000 && initial.whiteX > 165, JSON.stringify(initial))
    assert(initial.redY > 87 && initial.redY < 124, JSON.stringify(initial))
    const mouse = page.mouse
    await mouse.move(330, 376)
    await mouse.down()
    await mouse.move(338, 225, { steps: 8 })
    const lifted = await frame(0.72)
    assert(lifted.redY < initial.redY - 12, JSON.stringify(lifted))
    await mouse.up()
    assert(Math.abs((await frame(2.4)).redY - initial.redY) < 4)
    const auto = page.locator('#auto')
    assert.equal(await auto.getAttribute('aria-checked'), 'true')
    await page.evaluate(() => {
      window.oldRandom = Math.random
      Math.random = () => 0
    })
    const leave = () =>
      page.evaluate(() =>
        document.documentElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })),
      )
    const heard = () => page.evaluate(() => samples.length)
    const soundStart = await heard()
    await mouse.move(1062, 41)
    const watching = await frame(5.6)
    await leave()
    const forward = await frame(0.7)
    assert(
      watching.eyes.every((x, i) => x > forward.eyes[i] + 6),
      JSON.stringify({ watching, forward }),
    )
    assert.equal(await heard(), soundStart)
    await frame(3.83)
    assert((await heard()) > soundStart, 'no ambient routine after leaving')
    await mouse.move(18, 42)
    const left = await frame(0.86)
    assert(
      left.eyes.every((x, i) => x < forward.eyes[i] - 6),
      JSON.stringify({ left, forward }),
    )
    await click('#auto')
    assert.equal(await auto.getAttribute('aria-checked'), 'false')
    const silent = await heard()
    await leave()
    await frame(6.3)
    assert.equal(await heard(), silent, 'autonomy active while disabled')
    await page.evaluate(() => {
      Math.random = window.oldRandom
    })
    await click('#auto')
    await mouse.move(60, 226)
    await mouse.down()
    await mouse.move(630, 226, { steps: 10 })
    await mouse.up()
    const rear = await frame(0.6)
    assert(rear.whiteX < 155 && rear.white > 4400, JSON.stringify(rear))
    await key('r')
    await frame(0.64)
    await mouse.move(735, 305)
    await mouse.wheel(0, -464)
    await page.waitForTimeout(90)
    const zoomed = await frame(0.65)
    assert(zoomed.white > initial.white * 1.55, 'zoom')
    await key('r')
    await frame(0.7)
    await key('e')
    await frame(0.52)
    const tabs = () => page.locator('[data-tab]:visible').allTextContents()
    const pressed = (s) => page.locator(s).getAttribute('aria-pressed')
    assert.deepEqual(await tabs(), ['表情', '动作', '叫声', '换装'])
    const beforeFaces = await page.evaluate(() => samples.length)
    const faces = await page.locator('#faces button').count()
    assert(faces >= 12)
    for (let i = 0; i < faces; i++) {
      await page.evaluate((n) => document.querySelectorAll('#faces button')[n].click(), i)
      await frame(0.113)
    }
    assert.equal(await page.evaluate(() => samples.length), beforeFaces, 'face selection should be silent')
    await click('[data-tab=moves]')
    for (const k of [
      'sit',
      'hop',
      'walk',
      'bow',
      'turn',
      'wave',
      'sleep',
      'shake',
      'stretch',
      'present',
      'idle',
    ]) {
      await click('[data-id=' + k + ']')
      await frame(0.412)
    }
    assert.equal(await page.locator('#faces .face-icon').count(), 33)
    const iconPositions = () =>
      page
        .locator('#faces .face-icon')
        .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).backgroundPosition))
    await click('[data-pet="1"]')
    assert.equal(await pressed('[data-tab=moves]'), 'true')
    const first = await iconPositions()
    await click('[data-pet="0"]')
    const second = await iconPositions()
    assert.equal(new Set([...first, ...second]).size, 66)
    await click('[data-tab=sounds]')
    assert.equal(await page.locator('#audio,#speak,textarea').count(), 0)
    const calls = await page.locator('[data-bark]').evaluateAll((nodes) => nodes.map((b) => b.dataset.bark))
    assert.equal(calls.length, 9)
    const start = await page.evaluate(() => window.samples.length)
    for (const pet of [0, 1]) {
      await click('[data-pet="' + pet + '"]')
      for (const id of calls) {
        await click('[data-bark=' + id + ']')
        assert.match(await page.locator('#caption').textContent(), pet ? /小白/ : /小金毛/)
      }
      await click('#stop')
      assert.equal(await page.locator('#caption').textContent(), '')
    }
    const callsPlayed = await page.evaluate((n) => window.samples.slice(n), start)
    assert.equal(callsPlayed.length, 18)
    assert(callsPlayed.every(({ energy }) => energy > 1))
    assert.equal(new Set(callsPlayed.map((c) => c.energy)).size, 18)
    const takes = await page.evaluate(() => {
      const n = window.samples.length
      for (let i = 0; i < 9; i++) document.querySelector('[data-bark=hello]').click()
      document.getElementById('stop').click()
      return window.samples.slice(n).map((c) => c.energy)
    })
    assert.equal(new Set(takes).size, 4)
    assert(takes.every((value, i) => !i || value !== takes[i - 1]))
    await click('#sound')
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
    assert(await page.locator('[data-bark=hello]').isDisabled())
    await click('[data-tab=moves]')
    const n = await page.evaluate(() => samples.length)
    await click('[data-id=clap]')
    await frame(0.8)
    assert.equal(await page.evaluate(() => samples.length), n)
    await click('#sound')
    await click('[data-id=clap]')
    await frame(0.8)
    assert.equal(await page.evaluate(() => samples.length), n + 1)
    await click('#reset')
    await frame(0.41)
    await click('[data-pet="1"]')
    await click('[data-tab=wardrobe]')
    const noOutfit = '[data-slot=outfit][data-item=none]'
    const noHat = '[data-slot=accessory][data-item=none]'
    const soundCount = await page.evaluate(() => samples.length)
    assert.equal(await pressed(noOutfit), 'true')
    for (const id of ['berry', 'garden', 'sailor', 'sprout', 'bow', 'daisy', 'beret']) {
      await click('[data-item=' + id + ']')
      await frame(0.1)
      assert.equal(await pressed('[data-item=' + id + ']'), 'true')
    }
    await click('[data-pet="0"]')
    assert.equal(await pressed(noHat), 'true')
    assert.equal(await pressed(noOutfit), 'true')
    await click('[data-item=garden]')
    await click('[data-item=sprout]')
    await click('#undress')
    assert.equal(await pressed(noHat), 'true')
    assert.equal(await pressed(noOutfit), 'true')
    await click('[data-both]')
    await click('[data-pet="1"]')
    assert.equal(await pressed('[data-item=beret]'), 'true')
    assert.equal(await pressed('[data-item=sailor]'), 'true')
    assert.equal(await page.evaluate(() => samples.length), soundCount, 'dressing should be silent')
    await click('#options')
    assert(await page.locator('#save').isVisible())
    const saved = page.waitForEvent('download', { timeout: 9000 })
    await click('#save')
    const buf = await fs.readFile(await (await saved).path())
    verifyModel(buf, 3)
    const dressed = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
    for (const name of ['outfit_sailor', 'accessory_beret'])
      assert(dressed.nodes.some((o) => o.name === name))
    assert.deepEqual(dressed.nodes.find((o) => o.name === 'white').extras.wardrobe, {
      outfit: 'sailor',
      accessory: 'beret',
    })
    assert(
      dressed.images.some((o) => o.bufferView != null),
      'missing embedded fabric texture',
    )
    await click('#fullClips')
    const library = page.waitForEvent('download', { timeout: 30000 })
    await click('#save')
    const allClips = await fs.readFile(await (await library).path())
    verifyModel(allClips, 100)
    assert(allClips.includes('outfit_sailor') && allClips.includes('accessory_beret'))
    const baked = JSON.parse(allClips.toString('utf8', 20, 20 + allClips.readUInt32LE(12)))
    const root = baked.nodes.findIndex((o) => o.name === 'white')
    const wave = baked.animations.find((o) => o.name === 'Wave')
    for (const ch of wave.channels)
      if (ch.target.node === root && ch.target.path === 'translation') {
        const path = baked.accessors[wave.samplers[ch.sampler].output]
        assert(Math.max(Math.abs(path.min[0]), Math.abs(path.max[0])) < 0.15)
      }
    await click('[data-tab=moves]')
    await click('[data-both]')
    assert.deepEqual(await tabs(), ['互动', '聊天', '剧场'])
    assert.equal(await pressed('[data-tab=pairs]'), 'true')
    assert.equal(await page.locator('#pairs button').count(), 24)
    assert(await page.locator('#focus').isHidden())
    const lead = await page.locator('#lead').textContent()
    await click('#lead')
    assert.notEqual(await page.locator('#lead').textContent(), lead)
    await click('[data-id=hug]')
    await frame(0.4)
    assert.equal(await pressed('[data-id=hug]'), 'true')
    await click('[data-pet="0"]')
    assert.equal(await pressed('[data-id=hug]'), 'false')
    assert(await page.locator('#stop').isDisabled())
    assert.equal(await pressed('[data-tab=moves]'), 'true')
    await click('[data-both]')
    await click('[data-tab=stories]')
    for (const action of ['gold', 'white', 'party']) {
      await click('[data-act=' + action + ']')
      await frame(2)
      assert(await page.locator('#studio').isHidden())
      assert(await page.locator('#sound').isVisible())
      assert(await page.locator('#endStory').isVisible())
      await click('#endStory')
      await frame(0.25)
      assert(await page.locator('#stories').isVisible())
    }
    await key('d')
    await frame(1.89)
    await key('Escape')
    await frame(0.64)
    await key('e')
    await page.setViewportSize({ width: 375, height: 812 })
    await frame(0.4)
    const dock = await page.locator('#workspace').boundingBox()
    assert(dock.x >= 0 && dock.x + dock.width <= 375)
    assert(await page.locator('#studio').isHidden())
    const beforeChat = await page.evaluate(() => samples.length)
    await page.locator('[data-both]').click()
    await frame(0.64)
    const panel = await page.locator('aside').boundingBox()
    assert(panel.x >= 0 && panel.x + panel.width <= 375)
    await click('[data-tab=chats]')
    const chat = page.locator('#chatPlay')
    assert.equal(await page.evaluate(() => samples.length), beforeChat)
    await chat.click()
    await frame(0.15)
    assert.equal(await chat.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#speech').getAttribute('data-who'), '1')
    assert(await page.locator('#speech').isVisible())
    await frame(9)
    assert.equal(await chat.getAttribute('aria-pressed'), 'false')
    assert.equal(await page.evaluate(() => samples.length), beforeChat + 6)
    await click('[data-chat="1"]')
    assert.equal(await page.locator('#speech').getAttribute('data-who'), '0')
    await click('#stop')
    await frame(1.4)
    assert.equal(await page.evaluate(() => samples.length), beforeChat + 7, 'stopped chat kept playing')
    for (const i of [1, 0, 1]) {
      await click('[data-pet="' + i + '"]')
      if (i === 1) await click('[data-tab=sounds]')
      assert.equal(await pressed('[data-tab=sounds]'), 'true')
      await click('[data-bark=hello]')
      assert.match(await page.locator('#caption').textContent(), i ? /小白/ : /小金毛/)
    }
    await click('[data-both]')
    assert(await page.locator('#speech').isHidden())
    assert.equal(await pressed('[data-tab=chats]'), 'true')
    await click('#sound')
    assert(await chat.isDisabled())
    await click('#enableVoice')
    assert.equal(await pressed('#sound'), 'true')
    assert.equal(await page.evaluate(() => samples.length), beforeChat + 10)
    await chat.click()
    await frame(0.18)
    await click('[data-tab=stories]')
    assert(await page.locator('#speech').isHidden())
    await frame(1.5)
    assert.equal(await page.evaluate(() => samples.length), beforeChat + 11)
    await page.locator('#storyLink').click({ timeout: 4000 })
    await frame(0.4)
    await page.locator('#endStory').click({ timeout: 4000 })
    await frame(0.44)
    await click('#close')
    for (const id of ['park', 'coast', 'bedroom']) {
      const b = page.locator('[data-scene=' + id + ']')
      await b.click({ timeout: 4000 })
      await frame(0.41)
      assert.equal(await b.getAttribute('aria-pressed'), 'true')
      assert.equal(await chat.getAttribute('aria-pressed'), 'false')
      const rect = await b.boundingBox()
      assert(rect.x >= 0 && rect.x + rect.width <= 375)
    }
    await page.locator('#aboutButton').click({ timeout: 4000 })
    assert(await page.locator('dialog').isVisible())
    assert.match(await page.title(), /线条小狗3D版/)
    const about = page.locator('#about')
    assert.match(await about.innerText(), /代码 · MIT/)
    assert.match(await about.innerText(), /非官方同人作品.*免费体验.*Moonlab Studio.*线条小狗 Maltese/s)
    assert.equal(await about.locator('a[href="https://linktr.ee/moonlab_studio"]').count(), 1)
    for (const suffix of ['', '/issues']) {
      const link = about.locator('a[href="https://github.com/n0tssss/3d-maltese' + suffix + '"]')
      assert.equal(await link.getAttribute('target'), '_blank')
    }
    assert(await about.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth))
    for (const file of [
      'README.md',
      'AGENTS.md',
      'LICENSE',
      'NOTICE.md',
      'models/white.glb',
      'models/gold.glb',
      'dist/maltese3d.js',
    ]) {
      assert.equal(await about.locator('a[href="' + file + '"]').count(), 1, file)
      await fs.access(resolve(file))
    }
    assert.deepEqual(errors, [])
    console.log(
      'Passed offline UI, gestures, ' +
        faces +
        ' expressions, 11 sampled moves, audio, GLBs, story, narrow screen',
    )
  } finally {
    await b.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
