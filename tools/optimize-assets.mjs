import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, weld, prune, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const out = 'public/assets/'
mkdirSync(out, { recursive: true })
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const manifest = {}
function publish(name, ext, bytes, details) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const file = name + '.' + hash + '.' + ext
  writeFileSync(out + file, bytes)
  manifest[name] = { file, bytes: bytes.length, ...details }
}
for (const name of ['cone', 'barrel', 'coupe', 'downtown']) {
  const doc = await io.read('.cache/' + name + '.glb')
  await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  // Keep exact float positions. A 16-bit district grid can collapse paint onto asphalt.
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const root = doc.getRoot()
  if (root.listTextures().length) throw Error('Add KTX2 stage before introducing textures')
  const colliders = [],
    bounds = getBounds(root.listScenes()[0])
  let tris = 0
  for (const node of root.listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    if (node.getName().startsWith('COL_')) {
      colliders.push({ name: node.getName(), ...getBounds(node) })
      continue
    }
    for (const p of mesh.listPrimitives()) tris += p.getIndices().getCount() / 3
  }
  publish(name, 'glb', await io.writeBinary(doc), {
    tris,
    bounds,
    lods: [{ level: 0, tris }],
    colliders,
  })
}
publish('map', 'json', readFileSync('.cache/downtown.json'), { license: 'ODbL-1.0' })
writeFileSync(out + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n')
