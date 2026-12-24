// Node and the bundler read the same editable WAVs. The browser gets an
// embedded bank with no network requests or asynchronous codec dependency.
import { readdirSync, readFileSync } from 'node:fs'
const folder = new URL('./recordings/', import.meta.url)
export const bank = {}
for (const file of readdirSync(folder)
  .filter((f) => f.endsWith('.wav'))
  .sort()) {
  const wav = readFileSync(new URL(file, folder))
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE')
    throw Error(file + ' is not a WAV')
  let format = false,
    data
  for (let i = 12; i + 8 <= wav.length; ) {
    const key = wav.toString('ascii', i, i + 4),
      n = wav.readUInt32LE(i + 4)
    if (i + 8 + n > wav.length) throw Error(file + ' invalid chunk')
    if (key === 'fmt ')
      format =
        n >= 16 &&
        wav.readUInt16LE(i + 8) === 1 &&
        wav.readUInt16LE(i + 10) === 1 &&
        wav.readUInt32LE(i + 12) === 32000 &&
        wav.readUInt16LE(i + 22) === 16
    if (key === 'data') data = wav.subarray(i + 8, i + 8 + n)
    i += 8 + n + (n % 2)
  }
  if (!format || !data?.length || data.length % 2) throw Error(file + ' requires mono 32kHz 16-bit PCM')
  bank[file.slice(0, -4)] = data.toString('base64')
}
