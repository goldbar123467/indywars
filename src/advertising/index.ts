import * as T from 'three/webgpu'
import { mix, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Game } from '../gameplay/game'
import type { View } from '../render/view'
import { base } from '../world/assets'
import { paintBlade } from './blades'
import { paintPoster } from './posters'
import { paintSky } from './sky'
import { blades, boards, murals } from './locations'
import manifest from './manifest.json'

// Canvas coordinates are top down. GL texture coordinates start at the bottom.
// Each plate is painted once. No display refreshes the raster during animation.
function sheet(cols: number, paint: (c: CanvasRenderingContext2D, i: number) => void, count = 4) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const c = canvas.getContext('2d')!
  const w = canvas.width / cols,
    h = (canvas.height * cols) / 4
  for (let i = 0; i < count; i++) {
    c.save()
    c.translate((i % cols) * w, Math.floor(i / cols) * h)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    paint(c, i)
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function plate(slot: number, cols: number, width: number, height: number) {
  const geo = new T.PlaneGeometry(width, height)
  const coords = geo.getAttribute('uv')
  for (let i = 0; i < coords.count; i++) {
    // Keep a small margin inside each illustration for trilinear filtering.
    const u = 0.008 + coords.getX(i) * 0.984
    const v = 0.008 + coords.getY(i) * 0.984
    coords.setXY(i, ((slot % cols) + u) / cols, 1 - ((Math.floor(slot / cols) + 1 - v) * cols) / 4)
  }
  return geo
}

const campaigns = ['race', 'gridwear', 'night'] as const
const prints = ['soda', 'pork', 'vinyl', 'market'] as const
const secondsPerAd = 9

export class Advertising {
  private readonly night = uniform(0)
  private readonly first = uniform(new T.Vector2(0, 0.5))
  private readonly second = uniform(new T.Vector2(0.5, 0.5))
  private readonly sweep = uniform(-0.1)
  private readonly signs: { object: T.Object3D; range: number }[] = []
  private clock = 0

  constructor(
    private readonly view: View,
    private readonly game: Game,
  ) {
    const root = new URL('../advertising/', new URL(base, document.baseURI))
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    // A missing mount must never leave a free-standing picture over the sidewalk.
    void loader
      .loadAsync(new URL(manifest.file, root).href)
      .then(({ scene }) => {
        const part = (name: keyof typeof manifest.mounts) => {
          const mesh = scene.getObjectByName(name)
          if (!(mesh instanceof T.Mesh)) throw Error('Missing sign hardware: ' + name)
          return mesh.geometry as T.BufferGeometry
        }
        const steel = new T.MeshStandardNodeMaterial({
          vertexColors: true,
          roughness: 0.58,
          metalness: 0.32,
        })
        this.hangBlades(part('BladeArms'), steel)
        this.mountDisplays(part, steel)
      })
      .catch((e) => console.warn('Sign hardware unavailable', e))
    this.paintWalls()
    this.sync(0)
  }

  private install(object: T.Object3D, range: number) {
    this.view.scene.add(object)
    this.signs.push({ object, range })
  }

  private hangBlades(geometry: T.BufferGeometry, steel: T.Material) {
    const arms = new T.InstancedMesh(geometry, steel, blades.length)
    const art = texture(sheet(4, (c, i) => paintBlade(c, blades[i].id)))
    const enamel = new T.MeshStandardNodeMaterial({
      name: 'EMIS_Enamel',
      alphaTest: 0.44,
      roughness: 0.46,
    })
    enamel.colorNode = art.rgb.mul(0.29)
    enamel.opacityNode = art.a
    enamel.emissiveNode = art.rgb.mul(this.night.mul(vec3(1.48, 1.17, 0.93)).add(0.81))
    const panels: T.PlaneGeometry[] = []
    const row = new T.Group()
    row.name = 'Meridian blades'
    row.position.set(-3, 4.72, 108)
    blades.forEach(({ x, z, yaw }, i) => {
      const mount = new T.Matrix4()
        .makeRotationY(yaw)
        .setPosition(x - row.position.x, 0, z - row.position.z)
      arms.setMatrixAt(i, mount)
      // Independent front faces keep the lettering readable from both directions.
      for (const side of [-1, 1]) {
        const face = plate(i, 4, 2.2, 4.4)
        face
          .rotateY((side * Math.PI) / 2)
          .translate(side * 0.081, 2.2, 2.04)
          .applyMatrix4(mount)
        panels.push(face)
      }
    })
    row.add(arms, new T.Mesh(mergeGeometries(panels), enamel))
    this.install(row, 155)
  }

  private mountDisplays(
    part: (name: keyof typeof manifest.mounts) => T.BufferGeometry,
    steel: T.Material,
  ) {
    const atlas = sheet(2, (c, i) => paintSky(c, campaigns[i]), campaigns.length)
    const p = uv().mul(0.492).add(0.004)
    const a = texture(atlas, p.add(this.first)).rgb
    const b = texture(atlas, p.add(this.second)).rgb
    const line = uv().x.add(uv().y.sub(0.5).mul(0.14))
    const blend = smoothstep(this.sweep.sub(0.12), this.sweep, line).oneMinus()
    const poster = mix(a, b, blend)
    const led = new T.MeshStandardNodeMaterial({ name: 'EMIS_Marquee', roughness: 0.7 })
    led.colorNode = poster.mul(0.16)
    led.emissiveNode = poster.mul(this.night.mul(vec3(0.84, 0.68, 0.54)).add(0.94))
    const screen = new T.PlaneGeometry(10, 5).translate(5, 2.8, 0.038)
    for (const { x, y, z, yaw, rack, scale } of boards) {
      const cabinet = new T.Group()
      cabinet.name = rack
      cabinet.position.set(x, y, z)
      cabinet.rotation.y = yaw
      cabinet.scale.setScalar(scale)
      cabinet.add(new T.Mesh(part(rack), steel), new T.Mesh(screen, led))
      this.install(cabinet, 275)
    }
  }

  private paintWalls() {
    const ink = texture(sheet(2, (c, i) => paintPoster(c, prints[i]))).rgb
    const paint = new T.MeshStandardNodeMaterial({ roughness: 0.96 })
    paint.colorNode = ink
    paint.emissiveNode = ink.mul(this.night.mul(vec3(0.33, 0.23, 0.15)).add(0.13))
    for (const { id, width, x, y, z, yaw } of murals) {
      const mural = new T.Mesh(plate(prints.indexOf(id), 2, width, width / 2), paint)
      mural.name = 'Wall painting ' + id
      mural.position.set(x, y, z)
      mural.rotation.y = yaw
      mural.receiveShadow = true
      this.install(mural, 230)
    }
  }

  sync(dt: number) {
    const { state, camera } = this.view
    const { x, z } = state.photo || state.title ? camera.position : this.game.pose
    const radius = state.preset === 'Low' ? 0.72 : 1
    for (const { object, range } of this.signs) {
      const dx = x - object.position.x,
        dz = z - object.position.z
      object.visible = dx * dx + dz * dz < (range * radius) ** 2
    }
    const hour = state.filter === 'Golden Hour Hoosier' ? 17.25 : state.hour
    const altitude = Math.sin(((hour - 6) * Math.PI) / 12)
    this.night.value = 1 - T.MathUtils.smoothstep(altitude, -0.146, 0.132)
    if (dt <= 0 || state.title) return
    this.clock = (this.clock + dt) % (secondsPerAd * campaigns.length)
    const index = Math.floor(this.clock / secondsPerAd)
    const next = (index + 1) % campaigns.length
    this.first.value.set((index % 2) / 2, index < 2 ? 0.5 : 0)
    this.second.value.set((next % 2) / 2, next < 2 ? 0.5 : 0)
    const remaining = secondsPerAd - (this.clock % secondsPerAd)
    this.sweep.value = state.reduceMotion ? -0.1 : 1.23 - Math.min(1, remaining / 0.72) * 1.34
  }
}
