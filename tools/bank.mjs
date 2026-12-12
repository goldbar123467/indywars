import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, weld, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = root + 'public/bank/'
const cache = root + '.cache/bank/'
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
mkdirSync(cache, { recursive: true })
mkdirSync(output, { recursive: true })
const { map } = json(root + 'public/assets/manifest.json')
const { buildings } = JSON.parse(gunzipSync(readFileSync(root + 'public/assets/' + map.file)))
const walls = existsSync(root + '.cache/shops/fronts.json')
  ? json(root + '.cache/shops/fronts.json')
  : []
const stores = existsSync(root + 'public/shops/index.json')
  ? json(root + 'public/shops/index.json').shops
  : []
const round = (n) => Math.round(1000 * n) / 1000

// Match normalized CCW building edges from the retail and city generators.
function branch(id, building, edge) {
  if (walls.some(([b, e]) => b === building && e === edge)) throw Error('Reserved frontage ' + id)
  const { points } = buildings.find((b) => b.id === building)
  const area = points.reduce((sum, [x, z], i) => {
    const [a, b] = points[(i + 1) % points.length]
    return sum + x * b - z * a
  }, 0)
  const ring = area > 0 ? points.slice().reverse() : points
  const [x, z] = ring[edge],
    [u, v] = ring[(edge + 1) % ring.length]
  const yaw = Math.atan2(z - v, u - x)
  const shop = {
    id,
    kind: 'bank',
    name: 'Switchyard Savings',
    x: round((x + u) / 2 + 0.357 * Math.sin(yaw)),
    z: round((z + v) / 2 + 0.357 * Math.cos(yaw)),
    yaw,
    width: Math.min(13.5, round(Math.hypot(u - x, v - z) - 1)),
  }
  if (stores.some((s) => Math.hypot(s.x - shop.x, s.z - shop.z) < (s.width + shop.width) / 2))
    throw Error('Competing store at ' + id)
  return shop
}
const shops = [
  branch('switchyard-court', 340403987, 12),
  branch('switchyard-meridian', 338986226, 2),
  branch('switchyard-washington', 341041817, 3),
]
writeFileSync(cache + 'sites.json', JSON.stringify(shops))
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/bank.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Bank export failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
async function pack(key) {
  const doc = await io.read(cache + key + '.glb')
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const scene = doc.getRoot().listScenes()[0]
  const { min, max } = getBounds(scene)
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  const data = await io.writeBinary(doc)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'
  writeFileSync(output + file, data)
  console.log(file, data.byteLength, 'bytes')
  return { key, file, bounds, bytes: data.byteLength }
}
const lobby = await pack('lobby')
const rooms = [{ ...json(cache + 'room.json'), file: lobby.file }]
const tiles = [await pack('branches')]
writeFileSync(
  output + 'index.json',
  JSON.stringify(
    {
      rooms,
      tiles,
      shops,
      source: map.file,
      attribution: '© OpenStreetMap contributors',
      license: 'ODbL-1.0',
    },
    null,
    2,
  ) + '\n',
)
