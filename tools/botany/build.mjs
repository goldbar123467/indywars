import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'public/botany/'
const cache = root + '.cache/botany/'
for (const path of [cache, output]) mkdirSync(path, { recursive: true })
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/botany/shrub.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender shrub export failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
async function pack(level) {
  const name = 'ninebark_LOD' + level
  const doc = await io.read(cache + name + '.glb')
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  const meshes = doc.getRoot().listMeshes()
  const [prim] = meshes[0].listPrimitives()
  const triangles = prim.getIndices().getCount() / 3
  if (
    meshes.length !== 1 ||
    meshes[0].listPrimitives().length !== 1 ||
    !prim.getAttribute('COLOR_0') ||
    !prim.getAttribute('NORMAL') ||
    !triangles ||
    triangles > (level ? 220 : 1600)
  )
    throw Error('Invalid shrub ' + name)
  const points = prim.getAttribute('POSITION')
  let radius = 0
  for (let i = 0; i < points.getCount(); i++) {
    const [x, , z] = points.getElement(i, [])
    radius = Math.max(radius, Math.hypot(x, z))
  }
  const height = points.getMax([])[1]
  if (Math.abs(points.getMin([])[1]) > 0.001 || height < 0.8 || radius < 0.6)
    throw Error('Unexpected shrub bounds ' + name)
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const data = await io.writeBinary(doc)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const file = name + '.' + hash + '.glb'
  writeFileSync(output + file, data)
  console.log(file, data.byteLength, 'bytes', triangles, 'triangles')
  return { file, radius, height }
}
const high = await pack(0)
const low = await pack(1)
const models = [{ key: 'ninebark', ...high, low: low.file, radius: Math.max(low.radius, high.radius) }]
writeFileSync(output + 'index.json', JSON.stringify({ models }, null, 2) + '\n')
