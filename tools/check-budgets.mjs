import { readFileSync, statSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
await MeshoptDecoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const base = 'public/assets/'
const manifest = JSON.parse(readFileSync(base + 'manifest.json'))
const limits = { cone: 2000, barrel: 2000, coupe: 40000, downtown: 850000 }
for (const key of [...Object.keys(limits), 'map']) {
  const { file, tris, bytes, colliders } = manifest[key]
  const payload = readFileSync(base + file)
  assert.equal(bytes, payload.length)
  assert(file.includes(createHash('sha256').update(payload).digest('hex').slice(0, 12)), file)
  if (key !== 'map') {
    const root = (await io.readBinary(payload)).getRoot()
    assert(root.listExtensionsRequired().some((ext) => ext.extensionName === 'EXT_meshopt_compression'))
    assert.equal(root.listCameras().length, 0)
    assert.equal(root.listTextures().length, 0, 'M0 only supports untextured inputs')
    const renderNodes = root.listNodes().filter((n) => !n.getName().startsWith('COL_'))
    const actual = renderNodes
      .flatMap((n) => n.getMesh()?.listPrimitives() || [])
      .reduce((n, p) => n + p.getIndices().getCount() / 3, 0)
    assert.equal(actual, tris, file + ' triangle count')
    for (const { name } of colliders)
      assert(
        root.listNodes().some((n) => n.getName() === name && n.getMesh()),
        name,
      )
    assert(tris >= 50 && tris <= limits[key], key + ' has ' + tris + ' triangles')
    assert(colliders.length > 0, 'Missing proxy for ' + key)
  }
  console.log(file, bytes, 'bytes', tris ?? 0, 'tris')
}
const total = readdirSync(base).reduce((sum, file) => {
  const size = statSync(base + file).size
  assert(size <= 20e6, file)
  return sum + size
}, 0)
assert(total <= 400e6)
console.log('Assets:', total, 'bytes')
