const { chromium } = require('playwright-core')
const { build } = require('esbuild')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
;(async () => {
  const bundle = await build({
    stdin: {
      contents: `
  import {createActor} from './src/actor'
  import {exportGLB} from './src/export'
  globalThis.make=async kind=>{
    const p=createActor(kind,{yaw:0})
    const bytes=new Uint8Array(await exportGLB(p,{library:true}))
    const out=[]
    for(let k=0;k<bytes.length;k+=12288)out.push(btoa(String.fromCharCode(...bytes.subarray(k,k+12288))))
    p.dispose()
    return out.join('')
  }
 `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  })
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'msedge' })
  try {
    await fs.mkdir('models', { recursive: true })
    const page = await browser.newPage()
    page.on('console', (m) => console.log(m.text()))
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    for (const name of ['white', 'gold']) {
      const b = Buffer.from(await page.evaluate((n) => window.make(n), name), 'base64')
      assert.equal(b.toString('ascii', 0, 4), 'glTF')
      const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
      assert.equal(json.animations.length, 100)
      for (const anim of json.animations) {
        const paths = anim.channels.map((c) => c.target.node + '/' + c.target.path)
        assert(paths.length)
        assert.equal(new Set(paths).size, paths.length, 'Duplicate track in ' + anim.name)
      }
      console.log(name, b.length, json.nodes.length, json.animations.length, 'clips')
      await fs.writeFile('models/' + name + '.glb', b)
    }
  } finally {
    await browser.close()
  }
})()
