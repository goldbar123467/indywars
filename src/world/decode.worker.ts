import { Mesh, Vector3, type MeshStandardMaterial, type BufferAttribute } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { deinterleaveGeometry } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
type Attribute = [string, BufferAttribute['array'], number, boolean]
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

      // Meshopt output may be interleaved. Rebuilding the BufferAttribute
      // from a strided view directly would mix normals and positions.
      deinterleaveGeometry(g)
      const attributes: Attribute[] = []
      for (const name of ['position', 'normal', 'color', 'uv']) {
        const a = g.attributes[name]
        if (!a) continue
        attributes.push([name, a.array, a.itemSize, a.normalized])
        transfer.add(a.array.buffer as ArrayBuffer)
      }
      if (g.index) transfer.add(g.index.array.buffer as ArrayBuffer)
      const m = obj.material as MeshStandardMaterial
      const local = g.boundingSphere!
      const box = local.clone().applyMatrix4(obj.matrixWorld)
      parts.push({
        name: obj.name,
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
    })
    globalThis.postMessage({ ...data, parts, collision } satisfies Reply, { transfer: [...transfer] })
  } catch (error) {
    globalThis.postMessage({ ...data, parts: [], collision: [], error: String(error) } satisfies Reply)
  }
}
