import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = root + 'public/greenery/'
const cache = root + '.cache/greenery/'
mkdirSync(cache, { recursive: true })
mkdirSync(output, { recursive: true })
const { map } = JSON.parse(readFileSync(root + 'public/assets/manifest.json'))
const world = JSON.parse(gunzipSync(readFileSync(root + 'public/assets/' + map.file)))
const nearby = ([x, z]) => x > -160 && x < 1580 && z > -1530 && z < 440
const corridors = {
  lamps: world.lamps.filter(nearby),
  roads: world.roads.filter((r) => r.points.some(nearby)),
}
writeFileSync(cache + 'corridors.json', JSON.stringify(corridors))
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/greenery.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Greenery export failed')
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const tiles = []
for (const [key, label] of [
  ['meridian', 'Circle gardens and Meridian Street'],
  ['mass_ave', 'Mass Ave in bloom'],
]) {
  const doc = await io.read(cache + key + '.glb')
  const scene = doc.getRoot().listScenes()[0]
  let tris = 0
  for (const node of doc.getRoot().listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      if (node.getName().startsWith('COL_')) p.setMaterial(null).setAttribute('NORMAL', null)
      else {
        if (!p.getAttribute('COLOR_0')) throw Error('Missing vertex colors on ' + node.getName())
        tris += p.getIndices().getCount() / 3
      }
    }
  }
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const data = await io.writeBinary(doc)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'
  const { min, max } = getBounds(scene)
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  writeFileSync(output + file, data)
  tiles.push({ key, label, file, bounds, bytes: data.byteLength })
  console.log(file, data.byteLength, 'bytes', tris, 'visible triangles')
}
writeFileSync(
  output + 'index.json',
  JSON.stringify(
    { tiles, attribution: '© OpenStreetMap contributors', license: 'ODbL-1.0', source: map.file },
    null,
    2,
  ) + '\n',
)
