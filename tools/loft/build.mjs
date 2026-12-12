import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'public/loft/'
const cache = root + '.cache/loft/'
mkdirSync(cache, { recursive: true })
mkdirSync(output, { recursive: true })
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const run = spawnSync(
  blender,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/loft/export.py'],
  { cwd: root, stdio: 'inherit', windowsHide: true },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Blender loft build failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(cache + 'loft.glb')
let tris = 0
for (const node of doc.getRoot().listNodes()) {
  for (const prim of node.getMesh()?.listPrimitives() ?? []) {
    tris += prim.getIndices().getCount() / 3
    if (node.getName().startsWith('COL_')) prim.setMaterial(null).setAttribute('NORMAL', null)
  }
}
await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
doc.createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const data = await io.writeBinary(doc)
const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
const file = 'loft.' + hash + '.glb'
writeFileSync(output + file, data)
const index = {
  file,
  spawn: [1.45, -2.85, 2.35],
  actions: [
    { x: 7, z: -8, type: 'elevator', label: 'Take elevator to garage' },
    { x: 6.82, z: 5.65, type: 'bed', label: 'Rest' },
    { x: 6.85, z: 0.95, type: 'wardrobe', label: 'Change outfit' },
    { x: -1.22, z: 6.55, type: 'stereo', label: 'Toggle stereo' },
    { x: -6, z: 12.75, type: 'view', label: 'Look out over downtown' },
  ],
}
writeFileSync(output + 'index.json', JSON.stringify(index, null, 2) + '\n')
console.log(file, data.byteLength, 'bytes', tris, 'triangles including proxies')
