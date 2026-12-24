import { build } from 'esbuild'
import { bank } from './src/bank.js'
const audioPlugin = {
  name: 'embedded-recordings',
  setup(builder) {
    builder.onLoad({ filter: /[\\/]src[\\/]bank[.]js$/ }, () => ({
      contents: 'export const bank = ' + JSON.stringify(bank),
      loader: 'js',
    }))
  },
}
import { readFile, writeFile, mkdir } from 'node:fs/promises'
await mkdir('dist', { recursive: true })
const [template, projectLicense, threeLicense] = await Promise.all(
  ['src/template.html', 'LICENSE', 'node_modules/three/LICENSE'].map((path) => readFile(path, 'utf8')),
)
const notice = (includeThree) => ({
  js:
    '/*!\nMaltese 3D — unofficial fan project. Original characters by Moonlab Studio (@moonlab_studio).\n' +
    'Source: https://linktr.ee/moonlab_studio — see NOTICE.md for credits and scope.\n' +
    'MIT applies to project code only. Character art, models and recordings are separate.\n' +
    projectLicense.trimEnd() +
    (includeThree ? '\n\nThree.js\n' + threeLicense.trimEnd() : '') +
    '\n*/',
})
const result = await build({
  entryPoints: ['src/main.js'],
  plugins: [audioPlugin],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'inline',
  charset: 'utf8',
  banner: notice(true),
})
const home = await readFile('src/home.html', 'utf8')
const cssHome = await readFile('src/home.css', 'utf8')
const atlas = await readFile('src/faces.webp', 'base64')
const html = template
  .replace('FACE_ATLAS', () => atlas)
  .replace('<!-- HOME -->', () => home)
  .replace('/* HOME CSS */', () => cssHome)
  .replace('/* BUNDLE */', () => result.outputFiles[0].text)
await writeFile('index.html', html)
console.log('index.html (' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB)')
await build({
  entryPoints: ['src/actor.js'],
  banner: notice(false),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  external: ['three', 'three/*'],
  target: 'es2020',
  outfile: 'dist/puppies.mjs',
  legalComments: 'inline',
  charset: 'utf8',
})
const base = {
  entryPoints: ['src/sdk.js'],
  plugins: [audioPlugin],
  bundle: true,
  platform: 'browser',
  target: 'es2020',
  charset: 'utf8',
  legalComments: 'inline',
}
await build({
  ...base,
  format: 'esm',
  external: ['three', 'three/*'],
  banner: notice(false),
  outfile: 'dist/sdk.mjs',
})
await build({
  ...base,
  format: 'iife',
  globalName: 'Maltese3D',
  minify: true,
  banner: notice(true),
  footer: { js: 'Maltese3D.definePet();' },
  outfile: 'dist/maltese3d.js',
})
