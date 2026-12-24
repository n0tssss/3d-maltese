import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { validateMotion } from 'maltese-and-goldie/core'

// Use the same validator as pet.loadMotion. A duet targets both dogs in the demo.
function check(data) {
  if (!data || !Object.hasOwn(data, 'tracks')) {
    const motion = validateMotion(data)
    return motion.name
  }

  const rows = ['gold', 'white'].map((kind) => {
    try {
      return validateMotion(data.tracks?.[kind])
    } catch (error) {
      throw new Error('tracks.' + kind + ' — ' + error.message)
    }
  })
  if (rows[0].duration !== rows[1].duration) throw new Error('双狗轨道的时长应相同')
  return rows.map((row) => row.name).join(' + ')
}

const files = (await readdir('motions', { recursive: true })).filter((name) => /\.json$/i.test(name)).sort()
if (!files.length) throw new Error('motions/ 中没有动作文件')
for (const file of files) {
  const path = join('motions', file)
  try {
    const data = JSON.parse(await readFile(path, 'utf8'))
    console.log(path, check(data))
  } catch (error) {
    console.error(path, error.message)
    process.exitCode = 1
  }
}
