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
const output = root + 'public/canopy/'
const cache = root + '.cache/canopy/'
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/canopy/export.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender canopy export failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

async function pack(key, low) {
  const name = key + (low ? '_LOD1' : '_LOD0')
  const doc = await io.read(cache + name + '.glb')
  // Snap to a sub-mm binary grid for compression while preserving real meter
  // positions and identity transforms for the instancing worker.
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0]
  const positions = prim.getAttribute('POSITION').getArray()
  for (let i = 0; i < positions.length; i++) positions[i] = Math.round(positions[i] * 1024) / 1024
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
  const bytes = await io.writeBinary(doc)
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const file = name + '.' + hash + '.glb'

  // Decode the compressed GLB with the game's pinned Three loader.
  const { scene } = await loader.parseAsync(bytes.slice().buffer, '')
  scene.updateMatrixWorld(true)
  const [tree] = scene.children
  if (
    scene.children.length !== 1 ||
    !tree.isMesh ||
    tree.children.length ||
    tree.name !== name ||
    !tree.matrixWorld.equals(new Matrix4()) ||
    tree.material.side !== DoubleSide ||
    !tree.material.vertexColors ||
    tree.material.transparent
  ) {
    throw Error(name + ' must be a single opaque, two-sided instance with baked transforms')
  }
  const { position, normal, color } = tree.geometry.attributes
  const index = tree.geometry.index
  const triangles = index.count / 3
  const [min, max] = low ? [200, 600] : [2000, 6000]
  if (
    color.count !== position.count ||
    normal.count !== position.count ||
    triangles < min ||
    triangles > max ||
    !Number.isInteger(triangles)
  ) {
    throw Error(name + ' exceeds budget or has incomplete vertex attributes')
  }
  // Reject any slivers that collapsed on the compression grid.
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i))
    b.fromBufferAttribute(position, index.getX(i + 1))
    c.fromBufferAttribute(position, index.getX(i + 2))
    if (!(b.sub(a).cross(c.sub(a)).lengthSq() > 0)) throw Error(name + ' contains a degenerate triangle')
  }
  let radius = 0
  let height = 0
  let base = Infinity
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const r = Math.hypot(position.getX(i), position.getZ(i))
    radius = Math.max(radius, r)
    height = Math.max(height, y)
    base = Math.min(base, y)
    if (y === 0 && r > 1.25) throw Error(name + ' has an off-center base')
  }
  if (base !== 0 || !(height >= 7 && height <= 12) || !Number.isFinite(radius))
    throw Error(name + ' has invalid dimensions')
  console.log(file, bytes.length, 'bytes', triangles, 'triangles', { radius, height })
  return { file, bytes, height, radius }
}

const models = []
const files = []
for (const key of readFileSync(cache + 'species.txt', 'utf8')
  .trim()
  .split(/\r?\n/)) {
  const near = await pack(key, false)
  const far = await pack(key, true)
  files.push(near, far)
  models.push({
    key,
    file: near.file,
    height: Number(near.height.toFixed(3)),
    radius: Math.ceil(Math.max(near.radius, far.radius) * 1000) / 1000,
    low: far.file,
  })
}
mkdirSync(output, { recursive: true })
for (const { file, bytes } of files) writeFileSync(output + file, bytes)
writeFileSync(output + 'index.json', JSON.stringify({ models }, null, 2) + '\n')
