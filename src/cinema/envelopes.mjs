// Run node src/cinema/envelopes.mjs after rendering the story voices.
import { execFileSync } from 'node:child_process'
import { readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const script = new URL('../story/scenes.json', import.meta.url)
const output = new URL('envelopes.json', import.meta.url)
const source = readFileSync(script, 'utf8')
const scenes = JSON.parse(source.replace(/^\uFEFF/, ''))
const keys = scenes.flatMap(({ id, lines }) => lines.map((_, i) => `${id}-${i}`))
if (!keys.length || new Set(keys).size !== keys.length) throw Error('Missing or duplicate story lines')

// Require every input up front. Never publish a partial set during voice rendering.
const inputs = keys.map((id) => {
  if (!/^scene-[a-z0-9_-]+-\d+$/.test(id)) throw Error(`Unexpected voice ID: ${id}`)
  const file = fileURLToPath(new URL(`../../public/voices/${id}.mp3`, import.meta.url))
  return { id, file, modified: statSync(file).mtimeMs }
})

const rate = 24000
const samples = rate / 25
function envelope(file) {
  const pcm = execFileSync(
    'ffmpeg',
    [
      '-nostdin',
      '-v',
      'error',
      '-xerror',
      '-i',
      file,
      '-ac',
      '1',
      '-ar',
      String(rate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { windowsHide: true, maxBuffer: rate * 2 * 60 },
  )
  const rms = []
  for (let offset = 0; offset < pcm.length; offset += samples * 2) {
    const end = Math.min(offset + samples * 2, pcm.length)
    let energy = 0
    for (let i = offset; i < end; i += 2) energy += (pcm.readInt16LE(i) / 32768) ** 2
    rms.push(Math.sqrt(energy / ((end - offset) / 2)))
  }
  // Ignore isolated peaks and gate quiet breaths around 30 dB below strong vowels.
  const reference = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.95)]
  if (!(reference > 0.003)) throw Error(`No audible speech in ${file}`)
  const gate = Math.max(0.003, reference * 0.032)
  return (
    rms
      .map((value) => {
        const level = Math.min(1, Math.max(0, (value - gate) / (reference - gate)))
        return Math.round(15 * level ** 0.7).toString(16)
      })
      .join('') + '0'
  )
}

const data = Object.fromEntries(inputs.map(({ id, file }) => [id, envelope(file)]))
if (
  readFileSync(script, 'utf8') !== source ||
  inputs.some(({ file, modified }) => statSync(file).mtimeMs !== modified)
) {
  throw Error('Script or voices changed during generation. Run again once rendering finishes.')
}
const staged = new URL(`envelopes.${process.pid}.tmp`, import.meta.url)
writeFileSync(staged, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
renameSync(staged, output)
console.log(`Wrote ${inputs.length} dialogue envelopes at 25 Hz`)
