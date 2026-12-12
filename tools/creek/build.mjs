import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { DoubleSide, Matrix4, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'public/creek/'
const keys = ['dogwood', 'redbud', 'willow']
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
    'blender/creek/export.py',
    '--',
    ...keys,
  ],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender creek build failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
mkdirSync(output, { recursive: true })

// Measure the shipped meshes with the same loader and decoder used by the game.
async function inspect(data, name, level) {
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    '',
  )
  scene.updateMatrixWorld()
  const [tree] = scene.children
  if (
    scene.children.length !== 1 ||
    !tree.isMesh ||
    tree.children.length ||
    tree.name !== name ||
    !tree.matrixWorld.equals(new Matrix4())
  )
    throw Error('Invalid tree transform ' + name)
  const { geometry, material } = tree
  const { position, normal, color } = geometry.attributes
  if (
    !normal ||
    !color ||
    !material.vertexColors ||
    material.side !== DoubleSide ||
    material.transparent
  )
    throw Error('Expected double-sided, opaque vertex paint on ' + name)
  const tris = geometry.index.count / 3
  const [min, max] = level ? [200, 600] : [2000, 6000]
  if (!Number.isInteger(tris) || tris < min || tris > max)
    throw Error(name + ' has ' + tris + ' triangles')
  let radius = 0
  const p = new Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    radius = Math.max(radius, Math.hypot(p.x, p.z))
    if (!Number.isFinite(p.lengthSq()) || !(p.fromBufferAttribute(normal, i).lengthSq() > 0.98))
      throw Error('Invalid vertex on ' + name)
  }
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (let i = 0; i < geometry.index.count; i += 3) {
    a.fromBufferAttribute(position, geometry.index.getX(i))
    b.fromBufferAttribute(position, geometry.index.getX(i + 1))
    c.fromBufferAttribute(position, geometry.index.getX(i + 2))
    if (!b.sub(a).cross(c.sub(a)).lengthSq()) throw Error('Collapsed triangle on ' + name)
  }
  geometry.computeBoundingBox()
  const height = geometry.boundingBox.max.y
  if (Math.abs(geometry.boundingBox.min.y) > 0.001 || height < 4 || height > 9 || !radius)
    throw Error('Invalid ground pivot or dimensions on ' + name)
  return { height, radius, tris }
}

async function publish(key, level) {
  const name = 'Creek_' + key + '_LOD' + level
  const doc = await io.read(root + '.cache/creek/' + name + '.glb')
  const [mesh] = doc.getRoot().listMeshes()
  const [prim] = mesh.listPrimitives()
  const color = prim.getAttribute('COLOR_0')
  // Pack Blender's linear RGBA16 into normalized RGBA8 before welding duplicates.
  const rgba = new Uint8Array(color.getCount() * 4)
  const values = []
  for (let i = 0; i < color.getCount(); i++) {
    color.getElement(i, values)
    rgba.set(
      values.map((v) => Math.round(255 * v)),
      i * 4,
    )
  }
  color.setArray(rgba).setNormalized(true)
  prim.getMaterial().setDoubleSided(true)
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  // The Meshopt filter writes normalized signed-byte normals, even with float positions.
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const data = await io.writeBinary(doc)
  const { height, radius, tris } = await inspect(data, name, level)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = key + (level ? '_lod1.' : '.') + hash + '.glb'
  writeFileSync(output + file, data)
  console.log(file, data.byteLength, 'bytes', tris, 'triangles')
  return { file, height, radius }
}

const models = []
for (const key of keys) {
  const high = await publish(key, 0)
  const low = await publish(key, 1)
  const height = Math.ceil(100 * Math.max(high.height, low.height)) / 100
  const radius = Math.ceil(100 * Math.max(high.radius, low.radius)) / 100
  models.push({ key, file: high.file, height, radius, low: low.file })
}
writeFileSync(output + 'index.json', JSON.stringify({ models }, null, 2) + '\n')
