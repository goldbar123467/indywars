import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'public/tower/'
mkdirSync(root + '.cache', { recursive: true })
mkdirSync(output, { recursive: true })
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/tower/export.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender tower build failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(root + '.cache/tower.glb')
for (const node of doc.getRoot().listNodes()) {
  if (!node.getName().startsWith('COL_')) continue
  for (const prim of node.getMesh().listPrimitives()) {
    prim.setMaterial(null).setAttribute('NORMAL', null)
  }
}
await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const data = await io.writeBinary(doc)
const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
const file = 'tower.' + hash + '.glb'
const manifest = {
  file,
  spawn: [7, -8, Math.PI / 2],
  actions: [
    { x: 7, z: -8, type: 'elevator', label: 'Ride to penthouse' },
    { x: 4.4, z: -5.4, type: 'garage', label: 'Access garage' },
  ],
}
writeFileSync(output + file, data)
writeFileSync(output + 'index.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(file, data.byteLength, 'bytes')
