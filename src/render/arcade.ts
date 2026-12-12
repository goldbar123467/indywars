import * as T from 'three/webgpu'
import type { Encounters, Tag } from '../gameplay/encounters'
import type { Game } from '../gameplay/game'
import type { View } from './view'

const tint = { Pulse: 0x40edff, Burst: 0xffae32, Melee: 0xffee92, Mug: 0x59ffc3 }
type Effect = { tag: Tag; age: number; start: T.Vector3; end: T.Vector3 }

function batch(view: View, geometry: T.BufferGeometry, count: number) {
  const material = new T.MeshBasicNodeMaterial({
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  view.scene.add(mesh)
  return mesh
}

// Keep the meter outside the 3D color grade and out of photo exports.
function centerFeedback(view: View, game: Game, encounters: Encounters) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 176
  surface.style.cssText =
    'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:88px;height:88px;pointer-events:none;display:none'
  surface.setAttribute('aria-hidden', 'true')
  const ctx = surface.getContext('2d')!
  const canvas = view.renderer.domElement
  if (canvas instanceof HTMLCanvasElement) canvas.after(surface)
  ctx.translate(88, 88)
  ctx.scale(2, 2)
  ctx.shadowColor = '#071229'
  ctx.shadowBlur = 4
  ctx.lineWidth = 2.35
  return () => {
    const visible =
      !view.state.photo &&
      !game.driving &&
      !game.transition &&
      !!(game.aiming || encounters.hit || encounters.reloading)
    surface.style.display = visible ? 'block' : 'none'
    if (!visible) return
    ctx.clearRect(-44, -44, 88, 88)
    ctx.strokeStyle = encounters.hit ? '#ffdd61' : encounters.locked ? '#42f2ee' : '#fffbe8'
    ctx.beginPath()
    const radius = encounters.locked ? 10 : 15
    for (let i = 0; i < 4; i++) {
      const alpha = ((i + (encounters.hit ? 0.5 : 0)) * Math.PI) / 2
      const x = Math.sin(alpha),
        y = Math.cos(alpha)
      ctx.moveTo(x * radius, y * radius)
      ctx.lineTo(x * (radius + (encounters.hit ? 10 : 5)), y * (radius + (encounters.hit ? 10 : 5)))
    }
    ctx.stroke()
    if (encounters.reloading) {
      ctx.beginPath()
      ctx.arc(0, 0, 23, -Math.PI / 2, Math.PI * (2 * encounters.charge - 0.5))
      ctx.strokeStyle = '#36e0ff'
      ctx.stroke()
    }
  }
}

export class Arcade {
  private orbs: T.InstancedMesh
  private hoops: T.InstancedMesh
  private temp = new T.Object3D()
  private color = new T.Color()
  private axis = new T.Vector3()
  private up = new T.Vector3(0, 1, 0)
  private effects: Effect[] = []
  private feedback: () => void
  private epoch = -1

  constructor(
    private view: View,
    private game: Game,
    private encounters: Encounters,
  ) {
    const kit = game.assets.streets
    this.orbs = batch(view, (kit.getObjectByName('particle') as T.Mesh).geometry, 256)
    this.hoops = batch(view, (kit.getObjectByName('ring') as T.Mesh).geometry, 40)
    this.feedback = centerFeedback(view, game, encounters)
  }
  private append(mesh: T.InstancedMesh, rgb: number, energy: number) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    this.temp.updateMatrix()
    mesh.setMatrixAt(mesh.count, this.temp.matrix)
    mesh.setColorAt(mesh.count, this.color.set(rgb).multiplyScalar(energy))
    mesh.count++
  }
  private draw(effect: Effect) {
    const { age, start, end, tag } = effect
    const rgb = tint[tag.kind],
      range = tag.kind === 'Pulse' || tag.kind === 'Burst'
    const motion = this.game.reduce ? 0 : 1
    const faint = Math.max(0, 1 - age / 0.21)
    const t = this.temp
    if (faint && range) {
      const axis = this.axis.subVectors(end, start)
      const d = axis.length()
      if (d > 0.05) {
        t.quaternion.setFromUnitVectors(this.up, axis.normalize())
        t.position.lerpVectors(start, end, 0.5)
        const width = (tag.kind === 'Burst' ? 0.11 : 0.16) * faint
        t.scale.set(width, d * 1.08, width)
        this.append(this.orbs, rgb, 2.65 * faint)
        t.scale.set(width * 2.9, d, width * 2.9)
        this.append(this.orbs, rgb, 0.36 * faint)
        t.position.lerpVectors(start, end, Math.min(1, age * 10))
        t.scale.setScalar(0.25 * faint)
        this.append(this.orbs, 0xffffff, 1.7 * faint)
      }
    }
    if (tag.result === 'miss' && range) return
    const f = Math.min(1, age / (tag.result === 'cash' ? 0.71 : 0.38))
    const tumble = tag.result === 'tumble'
    t.position.copy(end)
    if (tag.result === 'cash') t.position.y += f * motion
    t.quaternion.copy(this.view.camera.quaternion)
    t.rotateX(Math.PI / 2)
    t.scale.setScalar(0.29 + f * motion * (tumble ? 1.04 : 0.56))
    this.append(this.hoops, rgb, (1 - f) * 2.16)
    if (tumble) {
      t.quaternion.identity()
      t.position.y = 0.079
      t.scale.setScalar(0.75 + f * motion * 0.93)
      this.append(this.hoops, 0xffc536, (1 - f) * 1.52)
    }
    if (!this.view.state.effects.particles || !motion || tag.result === 'miss') return
    const count = Math.min(16, Math.round((tumble ? 13 : 8) * this.view.state.particles))
    for (let i = 0; i < count; i++) {
      const theta = (i * Math.PI * 2) / count
      const r = (0.27 + f * (tumble ? 1.24 : 0.81)) * (i % 2 ? 0.7 : 1)
      t.position.copy(end)
      t.position.x += r * Math.cos(theta)
      t.position.y += r * Math.sin(theta) + 0.35 * f
      t.position.z += r * Math.cos(theta * 3)
      t.rotation.set(theta * 2, theta, theta + 0.3)
      const w = 0.135 * (1 - f)
      t.scale.set(w, w * 1.85, w)
      this.append(this.orbs, i % 3 ? rgb : 0xfffae6, 2.45 * (1 - f))
    }
  }
  sync(dt: number) {
    this.orbs.count = this.hoops.count = 0
    const incoming = this.encounters.take()
    if (this.epoch !== this.game.epoch || this.game.driving) {
      this.effects = []
      this.epoch = this.game.epoch
    }
    if (!this.game.driving && !this.view.state.photo) {
      for (const tag of incoming) {
        const { start: a, end: b } = tag
        this.effects.push({
          tag,
          age: 0,
          start: new T.Vector3(a.x, a.y, a.z),
          end: new T.Vector3(b.x, b.y, b.z),
        })
      }
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const item = this.effects[i]
        this.draw(item)
        item.age += dt
        if (item.age > (item.tag.result === 'cash' ? 0.71 : 0.38)) this.effects.splice(i, 1)
      }
      const p = this.encounters.target
      if (p && this.game.aiming) {
        this.temp.position.set(p.x, 0.056, p.z)
        this.temp.rotation.set(0, 0, 0)
        this.temp.scale.setScalar(0.49)
        this.append(this.hoops, this.game.mode === 'Burst' ? tint.Burst : tint.Pulse, 0.86)
      }
    }
    for (const mesh of [this.orbs, this.hoops]) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
    this.feedback()
  }
}
