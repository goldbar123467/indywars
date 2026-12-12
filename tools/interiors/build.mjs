import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../', import.meta.url))
const out = root + 'public/interiors/'
const cache = root + '.cache/interiors/'
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/interiors/export.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender interior export failed')

mkdirSync(out, { recursive: true })
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const rooms = JSON.parse(readFileSync(cache + 'rooms.json', 'utf8'))
for (const room of rooms) {
  const doc = await io.read(cache + room.kind + '.glb')
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const primitives = doc.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives())
  let tris = 0
  for (const primitive of primitives) {
    const material = primitive.getMaterial()
    if (!material.getName().startsWith('EMIS_') && !primitive.getAttribute('COLOR_0')) {
      throw Error('Missing interior vertex colors for ' + room.kind)
    }
    material.setDoubleSided(false)
    tris += primitive.getIndices().getCount() / 3
  }
  const bytes = await io.writeBinary(doc)
  if (bytes.length > 20_000_000) throw Error(room.kind + ' exceeds size budget')
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  room.file = room.kind + '.' + hash + '.glb'
  writeFileSync(out + room.file, bytes)
  console.log(room.file, bytes.length, 'bytes', tris, 'triangles', primitives.length, 'primitives')
}
writeFileSync(out + 'index.json', JSON.stringify({ rooms }, null, 2) + '\n')
