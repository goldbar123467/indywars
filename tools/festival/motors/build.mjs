// Run from the repository root with node tools/festival/motors/build.mjs.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const output = root + 'public/motors/'
const cache = root + '.cache/motors/'
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  [
    '-b',
    '--factory-startup',
    '--python-exit-code',
    '1',
    '--python',
    'blender/festival/motors/motors.py',
  ],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender motors build failed')

const source = root + '.cache/downtown.json'
const map = existsSync(source) ? JSON.parse(readFileSync(source, 'utf8')) : null
if (!map) console.warn('Map clearance check skipped. Run npm run worldgen to enable it.')

// A disc enclosing even the flags must clear both sidewalks and trails.
function clearance(x, z, radius, ways, edge) {
  let minimum = Infinity
  for (const way of ways) {
    for (let i = 1; i < way.points.length; i++) {
      const [ax, az] = way.points[i - 1]
      const [bx, bz] = way.points[i]
      const u = bx - ax,
        v = bz - az
      const t = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1)))
      minimum = Math.min(minimum, Math.hypot(ax + t * u - x, az + t * v - z) - edge(way) - radius)
    }
  }
  if (!(minimum > 0)) throw Error('Display overlaps a path')
  return minimum.toFixed(2)
}

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const tiles = []
let triangles = 0,
  bytes = 0
mkdirSync(output, { recursive: true })
for (const name of ['oval', 'kit']) {
  const key = 'motors_' + name
  const doc = await io.read(cache + name + '.glb')
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getName().startsWith('COL_')) continue
    for (const prim of node.getMesh().listPrimitives())
      prim.setMaterial(null).setAttribute('NORMAL', null)
  }
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const { min, max } = getBounds(doc.getRoot().listScenes()[0])
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  const data = await io.writeBinary(doc)
  const { scene } = await loader.parseAsync(data.slice().buffer, '')
  scene.updateMatrixWorld(true)
  const [x, , z] = scene.children[0].position.toArray()
  let radius = 0,
    tris = 0,
    proxies = 0,
    batches = 0
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { geometry: g, material: m } = mesh
    const count = g.index.count / 3
    if (mesh.name.startsWith('COL_')) {
      proxies += count
    } else {
      if (!g.attributes.color || !g.attributes.normal || !m.vertexColors)
        throw Error('Missing surface data')
      batches++
      tris += count
    }
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) radius = Math.max(radius, Math.hypot(pos.getX(i), pos.getZ(i)))
  })
  if (batches !== 3 || !proxies || !tris || !(min[1] < 0 && max[1] > 3 && max[1] < 4))
    throw Error('Invalid kit')
  if (map) {
    const road = clearance(x, z, radius, map.roads, (way) => way.width / 2 + 2.65)
    const trail = clearance(x, z, radius, map.trails, () => 2.85)
    console.log(key, 'Minimum clearance in metres to sidewalk', road, 'trail', trail)
  }
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'
  triangles += tris + proxies
  bytes += data.byteLength
  if (triangles > 60000 || bytes > 2000000) throw Error('Motors budget exceeded')
  writeFileSync(output + file, data)
  tiles.push({ key, file, bounds, bytes: data.byteLength })
  console.log(file, data.byteLength, 'bytes', tris, 'visible triangles', proxies, 'proxy triangles')
}
writeFileSync(output + 'index.json', JSON.stringify({ tiles }, null, 2) + '\n')
