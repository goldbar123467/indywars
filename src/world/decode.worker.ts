import {
  Box3,
  BufferGeometry,
  InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  Vector3,
  type MeshStandardMaterial,
  type BufferAttribute,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  deinterleaveGeometry,
  mergeGeometries,
  remapAttribute,
} from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
type Attribute = [string, BufferAttribute['array'], number, boolean, number?]
export type Packed = {
  name: string
  mat: string
  color: number[]
  rough: number
  metal: number
  matrix: number[]
  attributes: Attribute[]
  index: BufferAttribute['array'] | null
  sphere: [number, number, number, number]
  x: number
  z: number
  radius: number
}
export type Collision = {
  vertices: Float32Array
  indices: Uint32Array
  x: number
  z: number
  radius: number
}
export type Request = { key: string; url: string; generation: number }
export type Reply = Request & { parts: Packed[]; collision: Collision[]; error?: string }

// Market Street and the Circle gardens each contain a single 80k+ vertex
// primitive. Partition by triangle centroid to stagger uploads and allow
// frustum culling. A vertex on a seam is copied exactly, never interpolated.
function quadrants(g: BufferGeometry, index: BufferAttribute) {
  const pos = g.attributes.position
  const { x, z } = g.boundingSphere!.center
  const bins: number[][] = [[], [], [], []]
  const idx = index.array
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2]
    const east = pos.getX(a) + pos.getX(b) + pos.getX(c) > 3 * x
    const south = pos.getZ(a) + pos.getZ(b) + pos.getZ(c) > 3 * z
    bins[Number(east) + 2 * Number(south)].push(a, b, c)
  }
  const local = new Uint32Array(pos.count)
  const pieces: BufferGeometry[] = []
  for (const indices of bins) {
    if (!indices.length) continue
    local.fill(0)
    const original: number[] = []
    for (let i = 0; i < indices.length; i++) {
      const v = indices[i]
      if (!local[v]) local[v] = original.push(v)
      indices[i] = local[v] - 1
    }
    const part = new BufferGeometry().setIndex(indices)
    for (const [name, attr] of Object.entries(g.attributes))
      part.setAttribute(name, remapAttribute(attr, original))
    pieces.push(part)
  }
  return pieces
}

const identity = new Matrix4()

// Only coalesce the small opaque, non-shadow-casting strips within one
// layer. Bucket up to two adjacent 200 m cells per axis, then reject any
// combined box that would give a culling radius above 250 m.
function batchKey(mesh: Mesh) {
  const g = mesh.geometry
  if (!g.index || g.index.count > 240 * 3 || !mesh.matrixWorld.equals(identity)) return
  const prefix = /^(Roads|Fixtures|PaintLines)_/.exec(mesh.name)?.[1]
  if (!prefix || Array.isArray(mesh.material) || mesh.material.transparent || !g.boundingBox) return
  const { x, z } = g.boundingSphere!.center
  const layout = Object.entries(g.attributes)
    .map(([name, a]) => [name, a.array.constructor.name, a.itemSize, a.normalized].join(':'))
    .join(',')
  return [prefix, mesh.material.id, Math.floor(x / 400), Math.floor(z / 400), layout].join('/')
}

function proxy(mesh: Mesh): Collision {
  const geometry = mesh.geometry
  const position = geometry.getAttribute('position')
  // Normalized accessors, per-node origin shifts and the glTF axis conversion
  // must all be applied before sending positions to Rapier.
  const vertices = new Float32Array(position.count * 3)
  const v = new Vector3()
  for (let i = 0; i < position.count; i++)
    v.fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(vertices, i * 3)
  const indices = geometry.index
    ? new Uint32Array(geometry.index.array)
    : Uint32Array.from({ length: position.count }, (_, i) => i)
  const { center, radius } = geometry.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld)
  return { vertices, indices, x: center.x, z: center.z, radius }
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const { scene } = await loader.loadAsync(data.url)
    scene.updateMatrixWorld(true)
    const parts: Packed[] = []
    const collision: Collision[] = []
    const transfer = new Set<ArrayBuffer>()
    const batches = new Map<string, Mesh[]>()
    function pack(obj: Mesh, g: BufferGeometry, name = obj.name) {
      // Meshopt's signed byte normals have a fourth byte of padding. Keep
      // it so WebGPU does not allocate a subarray per vertex to repad them.
      // Arbitrary interleaving still needs the general unpacking path.
      for (const a of Object.values(g.attributes)) {
        if (!(a instanceof InterleavedBufferAttribute)) continue
        if (a.offset === 0 && a.data.stride === 4 && a.itemSize === 3 && a.array instanceof Int8Array)
          continue
        deinterleaveGeometry(g)
        break
      }
      const attributes: Attribute[] = []
      for (const name of ['position', 'normal', 'color', 'uv']) {
        const a = g.attributes[name]
        if (!a) continue
        const stride = a instanceof InterleavedBufferAttribute ? a.data.stride : undefined
        attributes.push([name, a.array, a.itemSize, a.normalized, stride])
        transfer.add(a.array.buffer as ArrayBuffer)
      }
      if (g.index) transfer.add(g.index.array.buffer as ArrayBuffer)
      const m = obj.material as MeshStandardMaterial
      // GLTFLoader uses half the box diagonal, which is loose on sparse streets.
      g.computeBoundingSphere()
      const local = g.boundingSphere!
      if (name.startsWith('Foliage')) local.radius += 0.25 // Maximum wind displacement in storms.
      const box = local.clone().applyMatrix4(obj.matrixWorld)
      parts.push({
        name,
        mat: m.name,
        color: m.color.toArray(),
        metal: m.metalness,
        rough: m.roughness,
        matrix: obj.matrixWorld.toArray(),
        attributes,
        index: g.index?.array ?? null,
        sphere: [local.center.x, local.center.y, local.center.z, local.radius],
        x: box.center.x,
        z: box.center.z,
        radius: box.radius,
      })
    }
    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return
      const g = obj.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      if (obj.name.startsWith('COL_')) {
        const collider = proxy(obj)
        collision.push(collider)
        transfer.add(collider.vertices.buffer as ArrayBuffer)
        transfer.add(collider.indices.buffer as ArrayBuffer)
        return
      }
      const key = batchKey(obj)
      if (key) {
        const batch = batches.get(key) ?? []
        batch.push(obj)
        batches.set(key, batch)
        return
      }
      if (g.index && g.attributes.position.count > 65535) {
        quadrants(g, g.index).forEach((part, i) =>
          pack(obj, part, i ? obj.name + '_part' + i : obj.name),
        )
      } else pack(obj, g)
    })
    for (const batch of batches.values()) {
      if (batch.length > 1) {
        const bounds = new Box3()
        for (const mesh of batch) bounds.union(mesh.geometry.boundingBox!)
        if (bounds.min.distanceToSquared(bounds.max) <= 500 * 500) {
          const merged = mergeGeometries(batch.map((mesh) => mesh.geometry))
          if (merged) {
            pack(batch[0], merged)
            continue
          }
        }
      }
      for (const mesh of batch) pack(mesh, mesh.geometry)
    }
    globalThis.postMessage({ ...data, parts, collision } satisfies Reply, { transfer: [...transfer] })
  } catch (error) {
    globalThis.postMessage({ ...data, parts: [], collision: [], error: String(error) } satisfies Reply)
  }
}
