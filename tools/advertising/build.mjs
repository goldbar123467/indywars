import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../', import.meta.url))
const win = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const bin = process.env.BLENDER_BIN || (existsSync(win) ? win : 'blender')
const run = spawnSync(
  bin,
  ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/advertising/hardware.py'],
  { cwd: root, windowsHide: true, stdio: 'inherit' },
)
if (run.error) throw run.error
if (run.status !== 0) throw Error('Advertising hardware export failed')

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(root + '.cache/advertising/hardware.glb')
await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const mounts = {}
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh()
  if (!mesh) continue
  const tris = mesh.listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0)
  if (tris < 50 || tris > 2000) throw Error('Out of budget: ' + node.getName())
  mounts[node.getName()] = { tris, bounds: getBounds(node) }
}
const bytes = await io.writeBinary(doc)
const file = 'hardware.' + createHash('sha256').update(bytes).digest('hex').slice(0, 12) + '.glb'
const out = root + 'public/advertising/'
mkdirSync(out, { recursive: true })
writeFileSync(out + file, bytes)
// Statically imported by Vite so the first drive needs only one request.
writeFileSync(
  root + 'src/advertising/manifest.json',
  JSON.stringify({ file, bytes: bytes.length, mounts }, null, 2) + '\n',
)
console.log(file, bytes.length, 'bytes', mounts)
