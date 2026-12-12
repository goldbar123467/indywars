import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { Box3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const source = root + 'blender/festival/vendors/'
const output = root + 'public/vendors/'
const cache = root + '.cache/vendors/'
const locations = JSON.parse(readFileSync(source + 'locations.json', 'utf8'))
const world = JSON.parse(readFileSync(root + '.cache/downtown.json', 'utf8'))

// Distance from the truck centre to a mapped strip's edge. The 4.25 m buffer
// covers the entire truck including the extended canopy and service props.
function clearance([x, z], lines) {
  let nearest = Infinity
  for (const { points, width = 0 } of lines) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1]
      const u = points[i][0] - a,
        v = points[i][1] - b
      const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
      nearest = Math.min(nearest, Math.hypot(x - a - u * t, z - b - v * t) - width / 2)
    }
  }
  return nearest
}

function validateSite(key, point) {
  const [x, z] = point
  const distance = clearance(point, world.roads)
  if (distance < 4.25 || clearance(point, world.water) < 4.25 || clearance(point, world.trails) < 4.25)
    throw Error(key + ' has insufficient road, water or trail clearance')
  for (const { id, points } of world.buildings) {
    let inside = false
    for (let i = 0; i < points.length; i++) {
      const [a, b] = points[i],
        [c, d] = points[(i + 1) % points.length]
      if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) inside = !inside
    }
    if (inside) throw Error(key + ' lies inside building ' + id)
  }
  console.log(key, 'centre to nearest road edge', distance.toFixed(2), 'm')
}

const preview = process.argv.includes('--preview')
for (const [key, point] of Object.entries(locations)) validateSite(key, point)
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const args = ['-b', '--factory-startup', '--python-exit-code', '1', '--python', source + 'export.py']
if (preview) args.push('--', '--preview')
const run = spawnSync(blender, args, { cwd: root, stdio: 'inherit', windowsHide: true })
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender vendor build failed')
if (preview) process.exit(0)

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const tiles = []
let totalBytes = 0,
  totalTris = 0
mkdirSync(output, { recursive: true })
for (const [name, [x, z]] of Object.entries(locations)) {
  const key = 'vendor_' + name
  const doc = await io.read(cache + name + '.glb')
  const scene = doc.getRoot().listScenes()[0]
  const proxy = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === 'COL_' + name)
  if (!proxy) throw Error('Missing vendor collider')
  for (const prim of proxy.getMesh().listPrimitives()) {
    prim.setAttribute('NORMAL', null).setAttribute('COLOR_0', null).setMaterial(null)
  }
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const { min, max } = getBounds(scene)
  const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
  const data = await io.writeBinary(doc)
  const bytes = data.byteLength
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + '.' + hash + '.glb'

  // Decode with the same loader as the stream worker before publishing the tile.
  const decoded = await loader.parseAsync(data.slice().buffer, '')
  decoded.scene.updateMatrixWorld()
  let tris = 0
  for (const prefix of ['Vendor_', 'Metal_', 'Neon_', 'COL_']) {
    const mesh = decoded.scene.getObjectByName(prefix + name)
    if (!mesh?.isMesh || !mesh.geometry.index) throw Error('Missing indexed mesh ' + prefix + name)
    const count = mesh.geometry.index.count / 3
    if (prefix === 'COL_') {
      if (count !== 36 || mesh.geometry.attributes.color)
        throw Error('Expected chassis, counter and cooler proxies')
      continue
    }
    if (!mesh.geometry.attributes.color || !mesh.geometry.attributes.normal)
      throw Error('Missing vertex data ' + prefix + name)
    if (prefix === 'Neon_' && !mesh.material.name.startsWith('EMIS_'))
      throw Error('Missing neon material')
    tris += count
  }
  const box = new Box3().setFromObject(decoded.scene, true)
  if (
    Math.abs(box.min.y) > 0.001 ||
    box.max.y < 4 ||
    box.max.y > 4.5 ||
    Math.abs((box.min.x + box.max.x) / 2 - x) > 1 ||
    Math.abs((box.min.z + box.max.z) / 2 - z) > 1
  )
    throw Error('Bad vendor placement for ' + key)
  if (name === 'meridian' && (box.min.x < -15.3 || box.max.x > -10.5 || box.max.z > 86))
    throw Error('Meridian vendor extends beyond its sidewalk space')
  totalBytes += bytes
  totalTris += tris
  if (totalBytes > 2000000 || totalTris > 60000) throw Error('Vendor kit over budget')
  writeFileSync(output + file, data)
  tiles.push({ key, file, bounds, bytes })
  console.log(file, bytes, 'bytes', tris, 'visible triangles', box.min.toArray(), box.max.toArray())
}
writeFileSync(output + 'index.json', JSON.stringify({ tiles }, null, 2) + '\n')
console.log('Vendor kit', totalBytes, 'bytes', totalTris, 'visible triangles')
