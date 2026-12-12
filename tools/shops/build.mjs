import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { place } from './place.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const cache = root + '.cache/shops/'
const output = root + 'public/shops/'
mkdirSync(cache, { recursive: true })
const source = readFileSync(root + '.cache/downtown.json')
const map = JSON.parse(source)
const entrances = JSON.parse(readFileSync(root + 'tools/shops/entrances.json', 'utf8'))
const { shops, fronts, wallYaw } = place(map, entrances)
writeFileSync(cache + 'fronts.json', JSON.stringify(fronts) + '\n')
writeFileSync(cache + 'locations.json', JSON.stringify({ shops, wallYaw }, null, 2) + '\n')
if (process.argv.includes('--fronts-only')) process.exit(0)

const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const result = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/shops/export.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (result.error) throw result.error
if (result.status !== 0) throw Error('Blender could not export the shop layer')

mkdirSync(output, { recursive: true })
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const tiles = []
for (const key of JSON.parse(readFileSync(cache + 'keys.json', 'utf8'))) {
  const doc = await io.read(cache + key + '.glb')
  const scene = doc.getRoot().listScenes()[0]
  let tris = 0
  for (const node of doc.getRoot().listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() || []) {
      if (!p.getAttribute('COLOR_0') || !p.getAttribute('NORMAL'))
        throw Error('Missing vertex attributes ' + node.getName())
      tris += p.getIndices().getCount() / 3
    }
  }
  if (!tris) throw Error('Empty shop tile ' + key)
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const { min, max } = getBounds(scene)
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  if (min[1] < -0.001 || max[1] > 4.501) throw Error('Shop outside height envelope ' + key)
  const data = await io.writeBinary(doc)
  if (data.byteLength > 20_000_000) throw Error('Shop file too large ' + key)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'
  writeFileSync(output + file, data)
  tiles.push({ key, file, bounds, bytes: data.byteLength })
  console.log(file, data.byteLength, 'bytes', tris, 'triangles')
}
const index = {
  tiles,
  shops,
  attribution: '© OpenStreetMap contributors',
  license: 'ODbL-1.0',
  snapshot: map.snapshot,
  sourceSHA256: createHash('sha256').update(source).digest('hex'),
}
writeFileSync(output + 'index.json', JSON.stringify(index, null, 2) + '\n')
console.log(
  shops.length,
  'shops in',
  tiles.length,
  'tiles,',
  tiles.reduce((n, t) => n + t.bytes, 0),
  'bytes',
)
