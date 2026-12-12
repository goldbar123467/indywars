import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, weld, prune, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'

const castOnly = process.argv.includes('--cast-only')
const out = castOnly ? '.cache/cast/' : 'public/assets/'
mkdirSync(out, { recursive: true })
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

function publish(name, ext, bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const file = name + '.' + hash + '.' + ext
  writeFileSync(out + file, bytes)
  return { file, bytes: bytes.length }
}

async function optimize(name) {
  const doc = await io.read('.cache/' + name + '.glb')
  // Keep the empty driver and door anchors through pruning.
  await doc.transform(
    dedup(),
    prune({ keepLeaves: true }),
    weld(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
  )
  // Keep exact float positions. A 16-bit district grid can collapse paint onto asphalt.
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const root = doc.getRoot()
  if (root.listTextures().length) throw Error('Add KTX2 stage before introducing textures')
  const colliders = []
  const bounds = getBounds(root.listScenes()[0])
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
  const entry = publish(name, 'glb', await io.writeBinary(doc))
  const clips = root.listAnimations().map((a) => a.getName())
  console.log(entry.file, entry.bytes, 'bytes', tris, 'tris')
  return { ...entry, tris, bounds, colliders, ...(clips.length ? { clips } : {}) }
}

const manifest = {}
const categories = ['characters', 'props', 'vehicles']
if (!castOnly) categories.push('city')
for (const folder of categories) {
  for (const script of readdirSync('blender/assets/' + folder).sort()) {
    if (!script.endsWith('.py') || script.startsWith('_')) continue
    const name = script.slice(0, -3)
    const entry = await optimize(name)
    const road = folder === 'vehicles' && name !== 'helicopter'
    const levels = road ? [1, 2] : folder === 'characters' ? [2] : []
    const lods = [{ level: 0, file: entry.file, bytes: entry.bytes, tris: entry.tris }]
    for (const level of levels) {
      const { file, bytes, tris } = await optimize(name + '_lod' + level)
      lods.push({ level, file, bytes, tris })
    }
    manifest[name] = { ...entry, lods }
  }
}
if (!castOnly) {
  const raw = readFileSync('.cache/downtown.json')
  const { tiles = [] } = JSON.parse(raw)
  for (const { key } of tiles) {
    if (!/^detail_[\w-]+$/.test(key)) throw Error('Invalid tile key: ' + key)
    if (!(key in manifest)) manifest[key] = await optimize(key)
  }
  manifest.map = {
    ...publish('map', 'json.gz', gzipSync(raw, { level: 9 })),
    license: 'ODbL-1.0',
  }
}
writeFileSync(out + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n')
