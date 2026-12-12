import { NodeIO, Logger } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { prune, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  .setLogger(new Logger(Logger.Verbosity.WARN))

// Blender exports linear vertex colors. Opaque RGBA8 avoids a padded
// three-byte interleaved attribute in Three's worker transfer path.
function packColors(color) {
  const array = new Uint8Array(color.getCount() * 4)
  const rgb = []
  for (let i = 0; i < color.getCount(); i++) {
    color.getElement(i, rgb)
    for (let c = 0; c < 3; c++) array[i * 4 + c] = Math.round(rgb[c] * 255)
    array[i * 4 + 3] = 255
  }
  color.setArray(array).setType('VEC4').setNormalized(true)
}

// Snapping can collapse the shortest source edges. Keep zero-area triangles
// out of the physics stream and avoid undefined face normals on render meshes.
function removeDegenerates(p, xyz) {
  const indices = p.getIndices()
  const a = indices.getArray()
  let count = 0
  for (let i = 0; i < a.length; i += 3) {
    const u = a[i] * 3,
      v = a[i + 1] * 3,
      w = a[i + 2] * 3
    const x = xyz[v] - xyz[u],
      y = xyz[v + 1] - xyz[u + 1],
      z = xyz[v + 2] - xyz[u + 2]
    const r = xyz[w] - xyz[u],
      s = xyz[w + 1] - xyz[u + 1],
      t = xyz[w + 2] - xyz[u + 2]
    if (x * s === y * r && y * t === z * s && z * r === x * t) continue
    a[count++] = a[i]
    a[count++] = a[i + 1]
    a[count++] = a[i + 2]
  }
  if (a.length !== count) indices.setArray(a.slice(0, count))
  return count / 3
}

export async function pack(raw, staging, key, buildings) {
  const doc = await io.read(`${raw}/${key}.glb`)
  const root = doc.getRoot()
  let hidden
  let visibleTris = 0,
    proxyTris = 0
  const bounds = [Infinity, Infinity, -Infinity, -Infinity]
  for (const node of root.listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const proxy = node.getName().startsWith('COL_')
    for (const p of mesh.listPrimitives()) {
      if (proxy) {
        hidden ??= doc
          .createMaterial('COL_hidden')
          .setAlphaMode('BLEND')
          .setBaseColorFactor([0, 0, 0, 0])
        p.setMaterial(hidden)
        for (const name of p.listSemantics()) if (name !== 'POSITION') p.setAttribute(name, null)
      } else {
        const color = p.getAttribute('COLOR_0')
        if (!color) throw Error(`${key}: missing vertex colors on ${node.getName()}`)
        packColors(color)
      }
      // Use dyadic grids to eliminate low mantissa noise in the Meshopt
      // streams without a decode transform. The buried base rounds down
      // 1.25 mm. Keep park elevation and its finer polygon boundaries.
      const xyz = p.getAttribute('POSITION').getArray()
      for (let i = 0; i < xyz.length; i += 3) {
        const park = xyz[i + 1] === Math.fround(-0.19)
        const grid = park ? 64 : 16
        const x = (xyz[i] = Math.round(xyz[i] * grid) / grid)
        const z = (xyz[i + 2] = Math.round(xyz[i + 2] * grid) / grid)
        if (!park) xyz[i + 1] = Math.round(xyz[i + 1] * 32) / 32
        bounds[0] = Math.min(bounds[0], x)
        bounds[1] = Math.min(bounds[1], z)
        bounds[2] = Math.max(bounds[2], x)
        bounds[3] = Math.max(bounds[3], z)
      }
      const triangles = removeDegenerates(p, xyz)
      if (proxy) proxyTris += triangles
      else visibleTris += triangles
    }
  }
  if (!visibleTris || (buildings && !proxyTris)) throw Error(`${key}: incomplete Blender export`)
  await doc.transform(weld(), prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
  const bytes = await io.writeBinary(doc)
  if (bytes.length >= 5000000) throw Error(`${key}: exceeds 5 MB`)
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const file = `${key}.${hash}.glb`
  writeFileSync(staging + '/' + file, bytes)
  return {
    entry: { key, file, bounds, bytes: bytes.length },
    visibleTris,
    proxyTris,
  }
}
