// Run from the project root. Default is an offline build of the pinned snapshot.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { availableParallelism } from 'node:os'
import { createInterface } from 'node:readline'
import { inputs, credits } from './source.mjs'
import { partition } from './partition.mjs'
import { pack } from './pack.mjs'

const mode = process.argv[2]
if (mode && !['--snapshot', '--refresh'].includes(mode))
  throw Error('Usage: node tools/metro/build.mjs [--refresh | --snapshot]')
const blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const bin = process.env.BLENDER_BIN || (existsSync(blender) ? blender : 'blender')
const jobs = Number(process.env.METRO_JOBS ?? Math.min(3, availableParallelism()))
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8) throw Error('Expected METRO_JOBS between 1 and 8')
const destination = 'public/metro'
mkdirSync('.cache', { recursive: true })
const work = mkdtempSync('.cache/metro-run-')
const raw = work + '/raw'
mkdirSync(raw)
function log(message) {
  console.log(message)
  appendFileSync('.cache/metro-progress.txt', new Date().toISOString() + ' ' + message + '\n')
}

const data = await inputs(mode)
const { tiles, stats } = partition(data)
const sources = Array.from({ length: jobs }, (_, i) => work + '/in' + i)
for (const folder of sources) mkdirSync(folder)
const counts = new Map()
let shard = 0
for (const [key, tile] of [...tiles].sort(([a], [b]) => a.localeCompare(b))) {
  writeFileSync(`${sources[shard++ % jobs]}/${key}.json`, JSON.stringify(tile))
  counts.set(key, tile.buildings.length)
}
tiles.clear()
log(
  `Generating ${counts.size} metro tiles with ${stats.buildings} buildings (${stats.excluded} district and ${stats.landmarksExcluded} site exclusions), ${stats.greenPieces} green polygons. Cache ${work}.`,
)

const entries = new Map()
let total = 0,
  visible = 0,
  proxies = 0
async function render(folder) {
  const child = spawn(
    bin,
    [
      '--background',
      '--factory-startup',
      '--threads',
      '2',
      '--python-exit-code',
      '1',
      '--python',
      'blender/metro/tiles.py',
      '--',
      folder,
      raw,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true },
  )
  const done = once(child, 'close')
  const output = createInterface({ input: child.stdout, crlfDelay: Infinity })
  const tail = []
  for await (const line of output) {
    tail.push(line)
    if (tail.length > 25) tail.shift()
    if (!line.startsWith('METRO_DONE ')) continue
    const key = line.slice('METRO_DONE '.length)
    if (!counts.has(key)) throw Error('Unexpected Blender tile ' + key)
    const { entry, visibleTris, proxyTris } = await pack(raw, work, key, counts.get(key))
    entries.set(key, entry)
    total += entry.bytes
    visible += visibleTris
    proxies += proxyTris
    if (entries.size % 50 === 0)
      log(`Packed ${entries.size}/${counts.size} tiles, ${total} bytes so far.`)
  }
  const [code] = await done
  if (code !== 0) throw Error('Blender failed in ' + folder + '\n' + tail.join('\n'))
}

await Promise.all(sources.map(render))
if (entries.size !== counts.size || !entries.size) throw Error('Incomplete metro tile set')
const ordered = [...entries.values()].sort((a, b) => a.key.localeCompare(b.key, 'en'))
const maxTile = Math.max(...ordered.map((t) => t.bytes))
const manifest = {
  ...credits,
  tileSize: data.region.tileSize,
  chunkSize: data.region.chunkSize,
  stats: { ...stats, bytes: total, maxTile, visibleTris: visible, proxyTris: proxies },
  tiles: ordered,
}
const index = JSON.stringify(manifest) + '\n'
if (total + Buffer.byteLength(index) >= 140000000)
  throw Error(`Metro exceeds 140 MB: ${total} GLB bytes`)
// Switch the index only after every referenced hash is available. Clean up
// superseded metro GLBs listed by the previous index, leaving other files alone.
mkdirSync(destination, { recursive: true })
const indexPath = destination + '/index.json'
const old = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')).tiles : []
for (const { file } of ordered) renameSync(work + '/' + file, destination + '/' + file)
writeFileSync(work + '/index.json', index)
renameSync(work + '/index.json', indexPath)
const keep = new Set(ordered.map((t) => t.file))
for (const { file } of old) {
  const path = destination + '/' + file
  if (/^metro_-?\d+_-?\d+\.[a-f0-9]{12}\.glb$/.test(file) && !keep.has(file) && existsSync(path))
    unlinkSync(path)
}
log(
  `METRO READY public/metro/index.json. ${ordered.length} tiles, ${total} bytes GLBs, largest ${maxTile}, ${stats.buildings} buildings, ${visible} visible and ${proxies} proxy triangles across all tiles.`,
)
console.log(manifest.stats)
