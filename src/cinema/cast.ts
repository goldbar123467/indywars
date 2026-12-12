import * as T from 'three/webgpu'
import { vertexColor } from 'three/tsl'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Assets } from '../world/assets'

// Preserve the Blender palette and a little detail on the unlit side of faces at night.
function costume(base: T.Material) {
  if (!(base instanceof T.MeshStandardMaterial)) return base
  const mat = new T.MeshStandardNodeMaterial({
    color: base.color,
    roughness: base.roughness,
    metalness: base.metalness,
    vertexColors: base.vertexColors,
    side: base.side,
  })
  mat.name = base.name
  if (base.vertexColors) mat.emissiveNode = vertexColor().rgb.mul(0.145)
  return mat
}

class Role {
  readonly root = new T.Group()
  private readonly mixer: T.AnimationMixer
  private readonly head?: T.Object3D
  private readonly jaw?: T.Object3D
  private readonly sampledHead = new T.Quaternion()
  private readonly sampledJaw = new T.Quaternion()
  private readonly clips = new Map<string, T.AnimationClip>()
  private readonly phase: number
  private active?: T.AnimationAction
  private gaze = 0
  private speech = 0

  constructor(id: string, gltf: GLTF) {
    this.root.name = 'cinema_' + id
    const model = clone(gltf.scene)
    this.root.add(model)
    model.traverse((node) => {
      if (node.name.startsWith('COL_')) node.visible = false
      if (!(node instanceof T.SkinnedMesh)) return
      node.frustumCulled = false
      node.castShadow = node.receiveShadow = true
      node.material = Array.isArray(node.material) ? node.material.map(costume) : costume(node.material)
    })
    this.head = model.getObjectByName('head')
    this.jaw = model.getObjectByName('jaw')
    this.mixer = new T.AnimationMixer(model)
    for (const clip of gltf.animations) this.clips.set(clip.name, clip)
    // Offset idle breathing and the tempo of gestures, even on a mission replay.
    this.phase = (id.charCodeAt(0) * 0.618034) % 1
  }

  animate(motion: string, dt: number, look: number, emphasis: number, nod: number) {
    if (this.active && dt === 0) return
    const clip = this.clips.get(motion) ?? this.clips.get('idle')
    if (!clip) return
    // Restore the sampled pose first. The mixer skips writing unchanged tracks.
    if (this.active) {
      this.head?.quaternion.copy(this.sampledHead)
      this.jaw?.quaternion.copy(this.sampledJaw)
    } else {
      this.gaze = look
    }
    if (this.active?.getClip() !== clip) {
      const next = this.mixer.clipAction(clip).reset().play()
      if (clip.name === 'idle')
        next.time = (this.mixer.time + this.phase * clip.duration) % clip.duration
      next.timeScale = clip.name === 'walk' ? 1 : 0.93 + 0.14 * this.phase
      if (this.active) next.crossFadeFrom(this.active, motion === 'walk' ? 0.12 : 0.22)
      this.active = next
    }
    this.mixer.update(dt)
    this.gaze = T.MathUtils.damp(this.gaze, look, 11, dt)
    this.speech = T.MathUtils.damp(this.speech, emphasis, 29, dt)
    if (this.head) {
      this.sampledHead.copy(this.head.quaternion)
      this.head.rotateY(this.gaze)
      this.head.rotateX(-nod - 0.027 * this.speech)
    }
    if (this.jaw) {
      this.sampledJaw.copy(this.jaw.quaternion)
      // The talk clip already articulates the jaw. Other gestures need the full cue.
      this.jaw.rotateX(-(clip.name === 'talk' ? 0.032 : 0.085) * this.speech)
      this.jaw.scale.y = 1 + 0.58 * this.speech
    }
  }

  reset() {
    if (!this.active) return
    this.head?.quaternion.copy(this.sampledHead)
    this.jaw?.quaternion.copy(this.sampledJaw)
    if (this.jaw) this.jaw.scale.y = 1
    this.mixer.stopAllAction()
    this.mixer.time = 0
    this.active = undefined
    this.speech = 0
  }
}

export class Cast {
  // At most one independent rig per speaking character. A late load never attaches
  // to the scene by itself, so skipping while loading cannot leave an actor behind.
  private readonly roles = new Map<string, Role | null>()

  constructor(private readonly assets: Assets) {
    this.roles.set('dez', new Role('dez', assets.player))
  }

  preload(ids: readonly string[]): void {
    for (const id of ids) {
      if (this.roles.has(id)) continue
      this.roles.set(id, null)
      void this.load(id)
    }
  }

  private async load(id: string) {
    try {
      const gltf = await this.assets.load(id)
      this.roles.set(id, new Role(id, gltf))
    } catch (error) {
      console.warn('Could not load cutscene cast member', id, error)
    }
  }

  take(id: string): T.Group | null {
    if (!this.roles.has(id)) this.preload([id])
    return this.roles.get(id)?.root ?? null
  }

  animate(id: string, motion: string, dt: number, look: number, emphasis: number, nod = 0): void {
    this.roles.get(id)?.animate(motion, dt, look, emphasis, nod)
  }

  reset(): void {
    for (const role of this.roles.values()) role?.reset()
  }
}
