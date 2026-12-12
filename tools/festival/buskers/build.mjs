// From the repo root, run node tools/festival/buskers/build.mjs after worldgen.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { getBounds, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const out = root + 'public/buskers/'
const cache = root + '.cache/buskers/'
mkdirSync(out, { recursive: true })
mkdirSync(cache, { recursive: true })
const world = JSON.parse(readFileSync(root + '.cache/downtown.json', 'utf8'))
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
    'blender/festival/buskers/build.py',
  ],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender buskers build failed')

// The circumscribed disk contains the full stage at any orientation. Measure
// clearance against road edges and closed footprints, including long segments.
function clearance({ min, max }, lines, closed) {
  const x = (min[0] + max[0]) / 2
  const z = (min[2] + max[2]) / 2
  const radius = Math.hypot(max[0] - x, max[2] - z)
  let gap = Infinity
  for (const { points, width = 0 } of lines) {
    let inside = false
    for (let i = closed ? 0 : 1; i < points.length; i++) {
      const [a, b] = points[(i + points.length - 1) % points.length]
      const [u, v] = points[i]
      const dx = u - a
      const dz = v - b
      if (closed && b > z !== v > z && x < a + ((z - b) * dx) / dz) inside = !inside
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
      gap = Math.min(gap, Math.hypot(x - a - t * dx, z - b - t * dz) - width / 2 - radius)
    }
    if (inside) return -radius
  }
  return gap
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
})
const tiles = []
let totalBytes = 0
let triangles = 0
for (const name of ['circle', 'mass', 'ripple']) {
  const key = 'buskers_' + name
  const doc = await io.read(cache + name + '.glb')
  const nodes = doc.getRoot().listNodes()
  const proxy = nodes.find((node) => node.getName() === 'COL_' + key)
  if (!proxy || nodes.length !== 2) throw Error('Unexpected nodes for ' + key)
  for (const prim of proxy.getMesh().listPrimitives())
    prim.setMaterial(null).setAttribute('NORMAL', null)
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  // Keep float positions. A district-wide grid can lose the small details of the instrument faces.
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const data = await io.writeBinary(doc)
  const decoded = (await io.readBinary(data)).getRoot()
  const mesh = decoded
    .listNodes()
    .find((node) => node.getName() === 'Buskers_' + name)
    ?.getMesh()
  const prim = mesh?.listPrimitives()[0]
  if (
    !prim?.getAttribute('COLOR_0') ||
    !prim.getAttribute('NORMAL') ||
    mesh.listPrimitives().length !== 1
  )
    throw Error('Missing colors, normals or merged geometry in ' + key)
  const size = getBounds(decoded.listScenes()[0])
  const roadGap = clearance(size, world.roads, false)
  const wallGap = clearance(size, world.buildings, true)
  if (!(roadGap > 2.65 && wallGap > 0)) throw Error(`${key} road/wall gaps ${roadGap}/${wallGap}`)
  const { min, max } = size
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  const bytes = data.byteLength
  const tris = prim.getIndices().getCount() / 3
  totalBytes += bytes
  triangles += tris
  if (totalBytes > 2_000_000 || triangles > 60_000) throw Error('Buskers aggregate budget exceeded')
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'
  writeFileSync(out + file, data)
  tiles.push({ key, file, bounds, bytes })
  console.log(
    file,
    bytes,
    'bytes',
    tris,
    'tris',
    roadGap.toFixed(2),
    'm road clearance',
    wallGap.toFixed(2),
    'm wall clearance',
  )
}
writeFileSync(out + 'index.json', JSON.stringify({ tiles }, null, 2) + '\n')
console.log('Buskers', totalBytes, 'bytes', triangles, 'visible triangles')
