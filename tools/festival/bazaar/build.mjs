import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const cache = root + '.cache/bazaar/'
const output = root + 'public/bazaar/'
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
    'blender/festival/bazaar/export.py',
  ],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender bazaar build failed')

const sites = JSON.parse(readFileSync(cache + 'sites.json', 'utf8'))
const worldFile = root + '.cache/downtown.json'
const world = existsSync(worldFile)
  ? JSON.parse(readFileSync(worldFile, 'utf8'))
  : JSON.parse(
      gunzipSync(
        readFileSync(
          root +
            'public/assets/' +
            JSON.parse(readFileSync(root + 'public/assets/manifest.json', 'utf8')).map.file,
        ),
      ),
    )

// Horizontal clearance from a stand centre to an OSM line or footprint edge.
function clearance(x, z, records, width, closed = false) {
  let best = Infinity
  for (const record of records) {
    const p = record.points
    let inside = false
    for (let i = 1; i < p.length + Number(closed); i++) {
      const [a, b] = p[i - 1],
        [c, d] = p[i % p.length]
      if (closed && b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) inside = !inside
      const u = c - a,
        v = d - b
      const t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
      best = Math.min(best, Math.hypot(x - a - t * u, z - b - t * v) - (width ?? record.width) / 2)
    }
    if (inside) return 0
  }
  return best
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
mkdirSync(output, { recursive: true })
const tiles = []
let totalTriangles = 0,
  totalBytes = 0
for (const [site, placements] of Object.entries(sites)) {
  const key = 'bazaar_' + site
  for (const [x, z, , kind] of placements) {
    const radius = kind === 'cart' ? 1.19 : 2.02
    const road = clearance(x, z, world.roads)
    const wall = clearance(x, z, world.buildings, 0, true)
    const water = clearance(x, z, world.water)
    const trail = clearance(x, z, world.trails, 5.7)
    if (Math.min(road - 2.3, wall, water - 2.7, trail) < radius)
      throw Error('Obstructed site ' + JSON.stringify({ site, kind, x, z, road, wall, water, trail }))
    console.log(
      site,
      kind,
      'clearance in metres (road, wall, water, trail)',
      [road, wall, water, trail].map((v) => (v - radius).toFixed(2)),
    )
  }
  const doc = await io.read(cache + site + '.glb')
  for (const node of doc.getRoot().listNodes()) {
    if (node.getName().startsWith('COL_')) {
      for (const p of node.getMesh().listPrimitives()) p.setMaterial(null).setAttribute('NORMAL', null)
    }
  }
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const data = await io.writeBinary(doc)
  const decoded = (await io.readBinary(data)).getRoot()
  const { min, max } = getBounds(decoded.listScenes()[0])
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  if (!min.concat(max).every(Number.isFinite) || Math.abs(min[1]) > 0.34 || max[1] < 2.4 || max[1] > 3.4)
    throw Error('Invalid ground or extents ' + key)
  if (site === 'meridian' && (max[0] - min[0] > 2 || max[2] - min[2] > 2 || max[2] >= 92))
    throw Error('Meridian cart too large or intruding into doorway')
  let visible = 0,
    collision = 0
  for (const node of decoded.listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const tris = p.getIndices().getCount() / 3
      if (node.getName().startsWith('COL_')) collision += tris
      else {
        if (!p.getAttribute('COLOR_0') || !p.getAttribute('NORMAL'))
          throw Error('Missing market attributes')
        visible += tris
      }
    }
  }
  if (!visible || !collision) throw Error('Incomplete tile ' + key)
  const bytes = data.byteLength
  totalTriangles += visible + collision
  totalBytes += bytes
  if (totalTriangles > 60000 || totalBytes > 2000000) throw Error('Bazaar budget exceeded')
  const file = key + '.' + createHash('sha256').update(data).digest('hex').slice(0, 12) + '.glb'
  writeFileSync(output + file, data)
  tiles.push({ key, file, bounds, bytes })
  console.log(file, bytes, 'bytes', visible, 'visible triangles', collision, 'proxy triangles')
}
writeFileSync(
  output + 'index.json',
  JSON.stringify({ tiles, attribution: '© OpenStreetMap contributors', license: 'ODbL-1.0' }, null, 2) +
    '\n',
)
console.log(totalBytes, 'bytes total,', totalTriangles, 'triangles including collision')
