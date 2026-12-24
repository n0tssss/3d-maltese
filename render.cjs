const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { join, resolve } = require('node:path')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const { execFileSync } = require('node:child_process')

// Render fixed time steps so the resulting movie does not depend on preview FPS.
async function record() {
  const newStory = process.argv.includes('--playtime')
  const seconds = newStory ? 27 : 34
  const output = resolve(
    process.argv.slice(2).find((v) => !v.startsWith('--')) ||
      (newStory ? '轮到我啦.mp4' : '壁炉旁的礼物.mp4'),
  )
  if (fs.existsSync(output)) throw new Error('文件已存在，请指定一个新的 MP4 文件名。')
  execFileSync('ffmpeg', ['-version'], { windowsHide: true })
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || 'msedge',
    headless: true,
    args: ['--ignore-gpu-blocklist', '--disable-background-timer-throttling'],
  })
  const dir = fs.mkdtempSync(join(tmpdir(), 'puppies-'))
  const raw = join(dir, 'frames.h264')
  const source = join(dir, 'sfx.pcm')
  try {
    await require('./score.cjs')(source, newStory)
    const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } })
    page.on('console', (msg) => console.log(msg.text()))
    page.on('pageerror', (err) => console.error(err))
    await page.exposeFunction('writeChunk', (chunk) => fs.appendFileSync(raw, Buffer.from(chunk, 'base64')))
    await page.addInitScript(() => {
      window.requestAnimationFrame = (fn) => {
        window.drawFrame = fn
        return 1
      }
    })
    await page.goto(pathToFileURL(resolve('index.html')).href + (newStory ? '#playtime' : '#demo'))
    await page.evaluate(async (frames) => {
      const canvas = document.querySelector('canvas')
      const composite = document.createElement('canvas')
      const width = (composite.width = innerWidth),
        height = (composite.height = innerHeight)
      const ctx = composite.getContext('2d', { alpha: false })
      const cfg = {
        codec: 'avc1.640032',
        width,
        height,
        framerate: 30,
        bitrate: 10200000,
        avc: { format: 'annexb' },
        latencyMode: 'quality',
      }
      if (!(await VideoEncoder.isConfigSupported(cfg)).supported)
        throw Error('当前环境不支持 WebCodecs H.264 编码。')
      let pending = [],
        failed
      const encoder = new VideoEncoder({
        error: (e) => {
          failed = e
        },
        output: (chunk) => {
          const data = new Uint8Array(chunk.byteLength),
            bytes = []
          chunk.copyTo(data)
          for (let j = 0; j < data.length; j += 16384)
            bytes.push(String.fromCharCode(...data.subarray(j, j + 16384)))
          pending.push(window.writeChunk(btoa(bytes.join(''))))
        },
      })
      encoder.configure(cfg)
      const start = performance.now()
      for (let i = 0; i < frames; i++) {
        window.drawFrame(start + (i * 1000) / 30)
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(canvas, 0, 0, width, height)
        const frame = new VideoFrame(composite, { timestamp: Math.round((i * 1e6) / 30), duration: 33333 })
        encoder.encode(frame, { keyFrame: i % 90 === 0 })
        frame.close()
        if (failed) throw failed
        if (encoder.encodeQueueSize > 18)
          await new Promise((r) => encoder.addEventListener('dequeue', r, { once: true }))
        if (i % 150 === 0) {
          await Promise.all(pending)
          pending = []
          console.log(i + '/' + frames)
        }
      }
      await encoder.flush()
      await Promise.all(pending)
      encoder.close()
    }, seconds * 30)
    execFileSync(
      'ffmpeg',
      [
        '-n',
        '-loglevel',
        'error',
        '-fflags',
        '+genpts',
        '-r',
        '30',
        '-i',
        raw,
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '1',
        '-i',
        source,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-t',
        String(seconds),
        '-movflags',
        '+faststart',
        output,
      ],
      { windowsHide: true },
    )
    console.log(output)
  } finally {
    await browser.close()
    fs.rmSync(source, { force: true })
    fs.rmSync(raw, { force: true })
    fs.rmdirSync(dir)
  }
}
record().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
