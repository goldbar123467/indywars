import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { DoubleSide, Matrix4, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'public/tuft/'
const cache = root + '.cache/tuft/'
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/tuft/export.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender grass export failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

// Check what instancing will see with the game's actual meshopt decoder.
async function inspect(data, name, low) {
  const { scene } = await loader.parseAsync(data.buffer, '')
  scene.updateMatrixWorld()
  const [mesh] = scene.children
  assert(scene.children.length === 1 && mesh.isMesh && mesh.name === name, name)
  assert(mesh.matrixWorld.equals(new Matrix4()), name + ' needs baked transforms')
  assert(mesh.material.side === DoubleSide && mesh.material.vertexColors, name + ' foliage material')
  const { attributes, index } = mesh.geometry
  const { position, normal, color } = attributes
  assert(position.count === normal.count && position.count === color.count, name)
  const tris = index.count / 3
  assert(low ? tris >= 50 && tris <= 70 : tris >= 300 && tris <= 550, name + ' ' + tris + ' tris')
  let height = 0,
    radius = 0,
    ground = Infinity
  const palette = new Set()
  for (let i = 0; i < position.count; i++) {
    height = Math.max(height, position.getY(i))
    ground = Math.min(ground, position.getY(i))
    radius = Math.max(radius, Math.hypot(position.getX(i), position.getZ(i)))
    palette.add([color.getX(i), color.getY(i), color.getZ(i)].join(','))
  }
  assert(ground === 0 && height > 0.1 && height < 1 && radius >= 1 && radius <= 2, name + ' bounds')
  assert(palette.size >= 8, name + ' lost blade gradients')
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i))
    b.fromBufferAttribute(position, index.getX(i + 1))
    c.fromBufferAttribute(position, index.getX(i + 2))
    assert(b.sub(a).cross(c.sub(a)).lengthSq() > 0, name + ' degenerate triangle')
  }
  return { radius, height, tris }
}

async function optimize(key, low) {
  const name = key + (low ? '_low' : '')
  const doc = await io.read(cache + name + '.glb')
  await doc.transform(
    dedup(),
    prune(),
    quantize({ pattern: /^COLOR_/ }),
    weld(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
  )
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const data = await io.writeBinary(doc)
  const stats = await inspect(data, name, low)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = name + '.' + hash + '.glb'
  console.log(file, data.byteLength, 'bytes', stats.tris, 'triangles')
  return { file, data, ...stats }
}

const models = []
const files = []
for (const key of JSON.parse(readFileSync(cache + 'keys.json', 'utf8'))) {
  const near = await optimize(key, false)
  const far = await optimize(key, true)
  assert(Math.abs(near.height / far.height - 1) < 0.1, key + ' mismatched LOD height')
  files.push(near, far)
  // Round bounds out to the nearest millimeter to cover both silhouettes.
  const height = Math.ceil(1000 * Math.max(near.height, far.height)) / 1000
  const radius = Math.ceil(1000 * Math.max(near.radius, far.radius)) / 1000
  models.push({ key, file: near.file, height, radius, low: far.file })
}
mkdirSync(output, { recursive: true })
for (const { file, data } of files) writeFileSync(output + file, data)
writeFileSync(output + 'index.json', JSON.stringify({ models }, null, 2) + '\n')
