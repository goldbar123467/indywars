import R from '@dimforge/rapier3d-compat'
import { InstancedMesh, Matrix4, Mesh, Vector3 } from 'three/webgpu'
import type { Group, Material, Object3D } from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { Game } from '../gameplay/game'
import type { View } from '../render/view'
import { base } from '../world/assets'

export interface Action {
  x: number
  z: number
  type: string
  label: string
}

export interface ResidenceAsset {
  root: Group
  actions: Action[]
  spawn?: [number, number, number]
}

type Manifest = Omit<ResidenceAsset, 'root'> & { file: string }

function collider(mesh: Mesh, matrix: Matrix4) {
  const { geometry } = mesh
  const position = geometry.getAttribute('position')
  const vertices = new Float32Array(position.count * 3)
  const point = new Vector3()
  // Read through the attribute so interleaved and normalized GLB data work too.
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(vertices, i * 3)
  }
  const indices = geometry.index
    ? new Uint32Array(geometry.index.array)
    : Uint32Array.from({ length: position.count }, (_, i) => i)
  if (matrix.determinant() < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const first = indices[i]
      indices[i] = indices[i + 1]
      indices[i + 1] = first
    }
  }
  return R.ColliderDesc.trimesh(vertices, indices).setFriction(0.18)
}

export async function loadResidenceAsset(
  view: View,
  game: Game,
  topic: 'loft' | 'tower',
): Promise<ResidenceAsset | null> {
  const installed: R.Collider[] = []
  try {
    const directory = new URL('../' + topic + '/', new URL(base, document.baseURI))
    const response = await fetch(new URL('index.json', directory))
    if (!response.ok) throw Error('HTTP ' + response.status)
    const { file, actions, spawn }: Manifest = await response.json()
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const { scene: root } = await loader.loadAsync(new URL(file, directory).href)
    root.position.set(967, topic === 'loft' ? 72 : 0, -828)
    root.updateMatrixWorld(true)

    const materials = new Map<Material, Material>()
    function surface(material: Material) {
      let node = materials.get(material)
      if (!node) {
        node = view.renderer.library.fromMaterial(material)
        if (node.transparent) node.depthWrite = false
        materials.set(material, node)
      }
      return node
    }

    // Multi-primitive glTF nodes may carry the COL_ name on a parent group.
    function visit(object: Object3D, inherited = false) {
      const proxy = inherited || object.name.startsWith('COL_')
      if (proxy) object.visible = false
      if (object instanceof Mesh) {
        if (proxy) {
          if (object instanceof InstancedMesh) {
            const matrix = new Matrix4()
            for (let i = 0; i < object.count; i++) {
              object.getMatrixAt(i, matrix)
              matrix.premultiply(object.matrixWorld)
              installed.push(game.world.createCollider(collider(object, matrix)))
            }
          } else {
            installed.push(game.world.createCollider(collider(object, object.matrixWorld)))
          }
        } else {
          const material = object.material
          object.material = Array.isArray(material) ? material.map(surface) : surface(material)
          object.receiveShadow = true
          object.castShadow = Array.isArray(material)
            ? material.every((m) => !m.transparent)
            : !material.transparent
        }
      }
      for (const child of object.children) visit(child, proxy)
    }
    visit(root)
    if (!installed.length) throw Error('Missing COL_ proxies')
    view.scene.add(root)
    return { root, actions: actions ?? [], spawn }
  } catch (error) {
    for (const item of installed) game.world.removeCollider(item, true)
    console.warn('Residence ' + topic + ' unavailable', error)
    return null
  }
}
