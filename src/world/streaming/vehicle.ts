import * as T from 'three/webgpu'
import { materialEmissive, mix, positionLocal, smoothstep, uniform, vec3, vertexColor } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function rigShadows(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj.name.startsWith('COL_')) obj.visible = false
    if (obj instanceof T.Mesh) {
      obj.castShadow = obj.receiveShadow = true
      if (obj instanceof T.SkinnedMesh) obj.frustumCulled = false
    }
  })
}

export function surface(base: T.MeshStandardMaterial) {
  const shader = new T.MeshStandardNodeMaterial({
    color: base.color,
    roughness: base.roughness,
    metalness: base.metalness,
    vertexColors: base.vertexColors,
    emissive: base.emissive,
    emissiveIntensity: base.emissiveIntensity,
    transparent: base.transparent,
    opacity: base.opacity,
    depthWrite: !base.transparent,
    side: base.side,
  })
  shader.name = base.name
  return shader
}

function heroControls() {
  const tint = uniform(new T.Color(0xffffff))
  const dent = uniform(0)
  const damageSide = uniform(1)
  const nose = positionLocal.z.negate().sub(1.18).max(0)
  const offset = positionLocal.x.sub(damageSide.mul(0.42))
  const impact = smoothstep(0.15, 1.68, offset.abs()).oneMinus().mul(dent).mul(nose)
  const wrinkle = positionLocal.x.mul(19).sin().mul(0.064).add(0.092)
  const panel = positionLocal.add(vec3(0, impact.mul(wrinkle), impact.mul(0.332)))
  const rim = mix(vec3(1), tint, smoothstep(0.19, 0.264, positionLocal.yz.length()).oneMinus())
  return { tint, dent, damageSide, panel, wheel: rim.mul(vertexColor().rgb) }
}

// LOD1 traffic only animates the wheels and lamps. Bake the stationary panels
// into car space once per model, preserving each material's vertex colors.
function combinePanels(root: T.Group) {
  const parts = new Map<T.Material, T.Mesh[]>()
  root.updateMatrixWorld(true)
  const inverse = root.matrixWorld.clone().invert()
  const relative = new T.Matrix4()
  root.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh) || Array.isArray(obj.material) || obj.name.startsWith('wheel_')) return
    const mat = obj.material
    if (mat.name !== 'CC_body' && mat.name !== 'CC_Paint' && mat.name !== 'EMIS_head') return
    const set = parts.get(mat) ?? []
    set.push(obj)
    parts.set(mat, set)
  })
  for (const [mat, meshes] of parts) {
    if (meshes.length < 2) continue
    const geometry = mergeGeometries(
      meshes.map((mesh) =>
        mesh.geometry.clone().applyMatrix4(relative.multiplyMatrices(inverse, mesh.matrixWorld)),
      ),
    )
    if (!geometry) continue
    const panel = new T.Mesh(geometry, mat)
    panel.name = meshes[0].name
    panel.castShadow = panel.receiveShadow = true
    for (const mesh of meshes) mesh.removeFromParent()
    root.add(panel)
  }
  root.traverse((obj) => {
    if (obj !== root && !obj.name.startsWith('wheel_')) obj.matrixAutoUpdate = false
  })
}

const traffic = new WeakMap<T.Group, T.Group>()
// Three uploads this uniform per mesh. Braking or flashing on one car never
// mutates another car's shared material or swaps its render pipeline.
const lamp = uniform(0).onObjectUpdate(({ object }) => object?.userData.lampIntensity ?? 0)
const emission = materialEmissive.mul(lamp)

function vehicleRig(source: T.Group, controls?: ReturnType<typeof heroControls>) {
  const cached = !controls && traffic.get(source)
  if (cached) return cached.clone()
  const root = source.clone()
  rigShadows(root)
  const materials = new Map<string, T.MeshStandardNodeMaterial>()
  root.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh) || Array.isArray(obj.material)) return
    const input = obj.material as T.MeshStandardMaterial
    const panel = controls && (obj.name === 'body' || obj.parent?.name === 'body')
    const wheel = controls && obj.name.startsWith('wheel_')
    const key = input.name + (panel ? '_panel' : wheel ? '_wheel' : '')
    let shader = materials.get(key)
    if (!shader) {
      shader = surface(input)
      if (input.name === 'CC_Paint') shader.metalness = 0.32
      if (controls && panel) shader.positionNode = controls.panel
      if (controls && wheel) {
        shader.colorNode = controls.wheel
        shader.vertexColors = false
      }
      if (input.name.startsWith('EMIS_')) {
        shader.emissiveIntensity = 1
        shader.emissiveNode = emission
      }
      materials.set(key, shader)
    }
    obj.material = shader
  })
  if (controls) return root
  combinePanels(root)
  traffic.set(source, root)
  return root.clone()
}

export type EffectPiece = { node: T.Object3D; velocity: T.Vector3; age: number }

const thresholds = [43, 26, 20, 15]

function intensity(name: string, light: boolean, stop: boolean, reverse: boolean, siren: number) {
  if (name === 'EMIS_head') return light ? 3.65 : 0
  if (name === 'EMIS_tail') return stop ? 4.2 : light ? 0.86 : 0.14
  if (name === 'EMIS_reverse') return reverse ? 2.9 : 0
  if (name === 'EMIS_siren_R') return siren < 0 ? 6 : 0
  if (name === 'EMIS_siren_B') return siren > 0 ? 6 : 0
  return 0
}

export class Vehicle {
  readonly root: T.Group
  readonly wheel: T.Object3D[] = []
  readonly door: Partial<Record<'L' | 'R', T.Object3D>> = {}
  readonly seat: T.Vector3
  readonly exits: Record<'L' | 'R', T.Vector3>
  private lamps: T.Mesh[] = []
  private controls?: ReturnType<typeof heroControls>
  private paint: T.Mesh[] = []
  private stock?: T.Color
  private parts: (T.Object3D | undefined)[]
  private trunk?: T.Object3D
  private debris: T.Object3D[][] = []
  private fractured = new Set<T.Object3D>()
  private health = Infinity
  spin = 0

  constructor(source: T.Group, hero = false) {
    if (hero) this.controls = heroControls()
    const root = (this.root = vehicleRig(source, this.controls))
    const pos = (name: string, x: number, y: number, z: number) =>
      root.getObjectByName(name)?.position.clone() ?? new T.Vector3(x, y, z)
    this.seat = pos('seat_driver', -0.41, 0.52, 0.05)
    this.exits = { L: pos('exit_L', -1.84, 0, 0), R: pos('exit_R', 1.84, 0, 0) }
    root.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || Array.isArray(obj.material)) return
      if (obj.material.name.startsWith('EMIS_')) this.lamps.push(obj)
      if (obj.material.name === 'CC_Paint') this.paint.push(obj)
    })
    for (const name of ['FL', 'FR', 'RL', 'RR']) {
      const wheel = root.getObjectByName('wheel_' + name)
      if (wheel) this.wheel.push(wheel)
    }
    for (const side of ['L', 'R'] as const) this.door[side] = root.getObjectByName('door_' + side)
    this.parts = [
      root.getObjectByName('bumper_F'),
      root.getObjectByName('bumper_R'),
      root.getObjectByName('hood'),
      this.door.R,
    ]
    this.trunk = root.getObjectByName('trunk')
  }

  style(color: string, rims: string) {
    if (!this.stock && this.paint.length) {
      const base = this.paint[0].material as T.MeshStandardNodeMaterial
      this.stock = base.color.clone()
      // The mission target uses the traffic sedan with its own paint.
      if (!this.controls) {
        const paint = base.clone()
        for (const mesh of this.paint) mesh.material = paint
      }
    }
    for (const mesh of this.paint) {
      const mat = mesh.material as T.MeshStandardNodeMaterial
      mat.color.set(color || this.stock!)
    }
    this.controls?.tint.value.set(rims || '#ffffff')
  }

  animate(spin: number, steer: number, light: boolean, stop: boolean, reverse: boolean, siren: number) {
    for (let i = 0; i < this.wheel.length; i++)
      this.wheel[i].rotation.set(spin, i < 2 ? steer : 0, 0, 'YXZ')
    for (const mesh of this.lamps) {
      const name = (mesh.material as T.MeshStandardNodeMaterial).name
      mesh.userData.lampIntensity = intensity(name, light, stop, reverse, siren)
    }
  }

  damage(hp: number, side: number, pieces: EffectPiece[], scene: T.Scene) {
    if (!this.controls || hp === this.health) return
    const { dent, damageSide } = this.controls
    this.health = hp
    if (hp > 98) this.fractured.clear()
    if (hp < 80 && !dent.value) damageSide.value = Math.sign(side) || 1
    dent.value = T.MathUtils.clamp((82 - hp) / 72, 0, 1)
    const hood = this.parts[2]
    if (hood) hood.rotation.x = dent.value * 0.174
    if (this.trunk) this.trunk.rotation.x = -dent.value * 0.079
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i]
      if (!part) continue
      part.visible = hp >= thresholds[i]
      if (part.visible || this.fractured.has(part)) continue
      this.fractured.add(part)
      // Reuse detached nodes across repairs. Three caches render objects by
      // mesh identity even after a piece leaves the scene.
      const pool = (this.debris[i] ??= [])
      let node = pool.find((item) => !item.parent)
      if (!node) {
        node = part.clone()
        node.visible = true
        pool.push(node)
      }
      part.updateWorldMatrix(true, false)
      part.matrixWorld.decompose(node.position, node.quaternion, node.scale)
      scene.add(node)
      const velocity = new T.Vector3(part === hood ? -2 : 3, 4.1, i === 0 ? -3 : 2).applyQuaternion(
        node.quaternion,
      )
      pieces.push({ node, age: 0, velocity })
    }
  }
}
