// Run after the local voice renderer. Standalone IDs retain the shared story cue formula.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const lines = JSON.parse(readFileSync(new URL('./broadcasts.json', import.meta.url), 'utf8'))
const turns = {}
for (const { id, cue } of lines) {
  if (cue !== 'talk') continue
  if (!/^talk-\d+-\d+$/.test(id) || Object.hasOwn(turns, id)) throw Error('Invalid talk ID ' + id)
  const seconds = Number(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      'public/voices/' + id + '.mp3',
    ]),
  )
  if (!Number.isFinite(seconds) || seconds <= 0) throw Error('Missing duration for ' + id)
  turns[id] = Math.ceil(seconds * 1000)
}
writeFileSync(new URL('./turns.json', import.meta.url), JSON.stringify(turns, null, 2) + '\n')
