import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = root + 'public/streets/'
const cache = root + '.cache/streets/'
mkdirSync(cache, { recursive: true })
mkdirSync(output, { recursive: true })
const assets = root + 'public/assets/'
const { map } = JSON.parse(readFileSync(assets + 'manifest.json', 'utf8'))
const raw = readFileSync(assets + map.file)
const { snapshot, buildings } = JSON.parse(map.file.endsWith('.gz') ? gunzipSync(raw) : raw)
const blocks = buildings.filter((b) => b.points.some(([x, z]) => Math.abs(x) < 200 && Math.abs(z) < 340))
writeFileSync(cache + 'blocks.json', JSON.stringify(blocks))
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const result = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/streets.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (result.error) throw result.error
if (result.status !== 0) throw Error('Blender could not export the downtown streets')
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const tiles = []
for (const [key, label] of [
  ['parade', 'Meridian and Monument Circle'],
  ['market', 'Market and Washington'],
]) {
  const doc = await io.read(cache + key + '.glb')
  const scene = doc.getRoot().listScenes()[0]
  let tris = 0
  for (const node of doc.getRoot().listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() || []) {
      if (!p.getAttribute('COLOR_0')) throw Error('Missing vertex colors ' + node.getName())
      tris += p.getIndices().getCount() / 3
    }
  }
  if (!tris) throw Error('Empty street decoration layer')
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const { min, max } = getBounds(scene)
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  const data = await io.writeBinary(doc)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'
  writeFileSync(output + file, data)
  tiles.push({ key, label, bounds, file, bytes: data.byteLength })
  console.log(file, data.byteLength, 'bytes', tris, 'triangles')
}
writeFileSync(
  output + 'index.json',
  JSON.stringify(
    {
      tiles,
      attribution: '© OpenStreetMap contributors',
      license: 'ODbL-1.0',
      source: map.file,
      snapshot,
    },
    null,
    2,
  ) + '\n',
)
