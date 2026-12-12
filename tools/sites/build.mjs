import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('../../', import.meta.url))
const { sites, attribution, license, source, snapshot } = JSON.parse(
  readFileSync(root + 'data/osm/sites/landmarks.json', 'utf8'),
)
const output = root + 'public/sites/'
const cache = root + '.cache/sites/'
mkdirSync(cache, { recursive: true })
mkdirSync(output, { recursive: true })
writeFileSync(
  root + '.cache/sites-exclude.json',
  JSON.stringify(Object.values(sites).flatMap((site) => site.exclude)) + '\n',
)
if (!process.argv.includes('--exclusions-only')) {
  const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
  const blender = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
  const run = spawnSync(
    blender,
    ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/sites/export.py'],
    { cwd: root, stdio: 'inherit', windowsHide: true },
  )
  if (run.error) throw run.error
  if (run.status !== 0) throw Error('Blender site build failed')

  await MeshoptEncoder.ready
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  const tiles = []
  for (const [name, { label }] of Object.entries(sites)) {
    const key = 'site_' + name
    const doc = await io.read(cache + name + '.glb')
    const scene = doc.getRoot().listScenes()[0]
    let tris = 0
    let collisionTris = 0
    for (const node of doc.getRoot().listNodes()) {
      if (!node.getMesh()) continue
      const proxy = node.getName().startsWith('COL_')
      for (const prim of node.getMesh().listPrimitives()) {
        const count = prim.getIndices().getCount() / 3
        if (proxy) {
          collisionTris += count
          prim.setMaterial(null).setAttribute('NORMAL', null)
        } else {
          if (!prim.getAttribute('COLOR_0')) throw Error('Missing vertex colors in ' + key)
          tris += count
        }
      }
    }
    if (!tris || !collisionTris) throw Error('Missing geometry in ' + key)
    await doc.transform(dedup(), prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
    // World coordinates reach 13 km. Keep float positions for the glazing and paving layers.
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
    const { min, max } = getBounds(scene)
    const bounds = [Math.floor(min[0]), Math.floor(min[2]), Math.ceil(max[0]), Math.ceil(max[2])]
    const data = await io.writeBinary(doc)
    const bytes = data.byteLength
    if (bytes >= 5_000_000) throw Error(key + ' exceeds the per-site size limit')
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
    const file = key + '.' + hash + '.glb'
    writeFileSync(output + file, data)
    tiles.push({ key, file, bounds, bytes, label })
    console.log(file, bytes, 'bytes', tris, 'visible triangles', collisionTris, 'proxy triangles')
  }
  const index = { tiles, attribution, license, source, snapshot }
  writeFileSync(output + 'index.json', JSON.stringify(index, null, 2) + '\n')
}
