import * as T from 'three/webgpu'
import { color, mix, positionGeometry, smoothstep, uniform, uv, vec3, vertexColor } from 'three/tsl'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { Game } from '../gameplay/game'
import { mixPose, wrap, type Pose } from '../gameplay/drive'
import type { Assets } from '../world/assets'
import { Vehicle, rigShadows, surface, type EffectPiece } from '../world/streaming/vehicle'
import type { Model } from '../physics/car'
import type { View } from './view'

function place(node: T.Object3D, p: Pose, y = 0.015) {
  node.position.set(p.x, y, p.z)
  node.rotation.set(0, p.yaw, 0, 'YXZ')
}
// All CC_actor skins use the same vertex-painted surface. Three resolves
// both this uniform and the skeleton for the mesh currently being drawn.
const clothing = uniform(new T.Vector4()).onObjectUpdate(({ object }) => object!.userData.clothing)
let skinMaterial: T.MeshStandardNodeMaterial | undefined
function dressed(base: T.MeshStandardMaterial) {
  if (!skinMaterial) {
    skinMaterial = surface(base)
    // Select the jacket in the bind pose, even while sitting or lying down.
    const height = positionGeometry.y
    const torso = smoothstep(0.96, 1.03, height).mul(smoothstep(1.44, 1.5, height).oneMinus())
    const fabric = vertexColor().rgb
    const tinted = fabric.mul(mix(vec3(1), clothing.rgb, torso.mul(clothing.w.oneMinus())))
    // Replace just the player's orange fabric from cast.py. Multiplying
    // blue by orange makes it almost black and also stains the white trim.
    const orange = smoothstep(0.002, 0.012, fabric.sub(color(0xe9471d)).length()).oneMinus()
    skinMaterial.vertexColors = false
    skinMaterial.colorNode = mix(tinted, clothing.rgb, orange.mul(clothing.w))
  }
  return skinMaterial
}

const single = new Set([
  'jump_start',
  'vault',
  'land',
  'punch',
  'hit',
  'shoot',
  'knockdown',
  'get_up',
  'turn',
])
class Performer {
  root: T.Object3D
  mixer: T.AnimationMixer
  active?: T.AnimationAction
  elapsed = 0
  readonly tint = new T.Vector4(1, 1, 1, 0)
  constructor(private source: GLTF) {
    this.root = clone(source.scene)
    rigShadows(this.root)
    this.root.traverseVisible((obj) => {
      if (!(obj instanceof T.SkinnedMesh) || Array.isArray(obj.material)) return
      obj.userData.clothing = this.tint
      obj.material = dressed(obj.material as T.MeshStandardMaterial)
      // Cover the full animation envelope, including knockdown. This also
      // avoids computing a new skinned vertex bound during frustum tests.
      obj.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), 2.25)
      obj.frustumCulled = true
    })
    this.mixer = new T.AnimationMixer(this.root)
  }
  recycle() {
    this.mixer.stopAllAction()
    this.active = undefined
    this.elapsed = 0
  }
  animate(name: string, dt: number, rate = 1, interval = 0, normalized?: number) {
    this.elapsed += dt
    if (this.active?.getClip().name !== name) {
      const clip = this.source.animations.find((c) => c.name === name)
      if (!clip) return
      const next = this.mixer.clipAction(clip).reset().play()
      const once = single.has(name) || normalized !== undefined
      next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity)
      next.clampWhenFinished = once
      if (this.active) next.crossFadeFrom(this.active, 0.106, false)
      this.active = next
    } else if (interval > this.elapsed || (this.elapsed === 0 && normalized === undefined)) return
    this.active.timeScale = rate
    this.active.paused = normalized !== undefined
    if (normalized !== undefined) this.active.time = this.active.getClip().duration * normalized
    this.mixer.update(this.elapsed)
    this.elapsed = 0
  }
}

const paints = [0xffffff, 0xf5af86, 0xb0c4de, 0xc1ccd1, 0xefdbbf].map((hex) => new T.Color(hex))
const neutral = new T.Color(0xfafafa)

// Keep far pedestrians and city traffic in a small number of draw calls.
function instances(scene: T.Scene, asset: GLTF) {
  let template: T.Mesh | undefined
  asset.scene.traverse((obj) => {
    if (obj instanceof T.Mesh && !obj.name.startsWith('COL_')) template = obj
  })
  if (!template) throw Error('Missing instancing geometry')
  const mesh = new T.InstancedMesh(
    template.geometry,
    surface(template.material as T.MeshStandardMaterial),
    192,
  )
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}
function trafficLights(scene: T.Scene) {
  const cone = new T.ConeGeometry(1, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5)
  const fog = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  fog.colorNode = vec3(1, 0.87, 0.59)
  fog.opacityNode = uv().y.pow(1.7).mul(0.13)
  const beams = new T.InstancedMesh(cone, fog, 180)
  beams.frustumCulled = false
  beams.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(beams)
  return beams
}

function contactShadows(scene: T.Scene) {
  const material = new T.MeshBasicNodeMaterial({ color: 0x080e19, transparent: true, depthWrite: false })
  const p = uv().sub(0.5).abs()
  const shape = p.x.pow(4).add(p.y.pow(4))
  material.opacityNode = smoothstep(0.002, 0.063, shape).oneMinus().mul(0.51)
  const ground = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, 288)
  ground.frustumCulled = false
  ground.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(ground)
  return ground
}

export class Actors {
  private player: Performer
  private vehicles = new Map<Model, Vehicle>()
  private model: Model = 'coupe'
  private cache = new Map<string, GLTF>()
  private requests = new Set<string>()
  private batches = new Map<string, T.InstancedMesh>()
  private walkers = new Map<number, { skin: string; rig: Performer }>()
  private traffic = new Map<number, { kind: Model; car: Vehicle }>()
  private extras = new Map<string, Performer[]>()
  private pool = new Map<Model, Vehicle[]>()
  private pieces: EffectPiece[] = []
  private headlights: T.SpotLight[] = []
  private heli?: T.Group
  private search = new T.SpotLight(0xcee8ff, 0, 100, 0.186, 0.54, 1.65)
  private beams: T.InstancedMesh
  private shadows: T.InstancedMesh
  private temp = new T.Object3D()
  private shirt = ''
  private frustum = new T.Frustum()
  private projection = new T.Matrix4()
  private bounds = new T.Sphere()
  private epoch = -1
  private cull = false
  private candidates: { id: number; distance: number }[] = []
  private visible: { id: number; distance: number }[] = []
  private seen = new Set<number>()
  private loading = 0
  private loads = 0
  private look = ''
  private target?: Vehicle
  constructor(
    private view: View,
    private root: T.Group,
    private assets: Assets,
    private game: Game,
  ) {
    const hero = new Vehicle(assets.car, true)
    this.vehicles.set('coupe', hero)
    root.add(hero.root)
    this.player = new Performer(assets.player)
    root.add(this.player.root)
    view.scene.add(this.search, this.search.target)
    this.beams = trafficLights(view.scene)
    this.shadows = contactShadows(view.scene)
    for (const x of [-0.68, 0.68]) {
      const light = new T.SpotLight(0xfff1cc, 0, 44, 0.35, 0.61, 1.58)
      light.position.set(x, 0.78, -2.53)
      light.target.position.set(x * 2, 0.035, -16)
      root.add(light, light.target)
      this.headlights.push(light)
    }
  }
  private shadow(p: Pose, model?: Model) {
    if (this.shadows.count >= this.shadows.instanceMatrix.count) return
    place(this.temp, p, 0.035)
    const bounds = model && this.assets.manifest[model].colliders[0]
    if (bounds)
      this.temp.scale.set(
        (bounds.max[0] - bounds.min[0]) * 1.34,
        1,
        (bounds.max[2] - bounds.min[2]) * 1.24,
      )
    else this.temp.scale.set(0.78, 1, 0.63)
    this.temp.updateMatrix()
    this.shadows.setMatrixAt(this.shadows.count++, this.temp.matrix)
  }
  private asset(name: string, level: number, urgent = false) {
    const key = name + '/' + level
    const result = this.cache.get(key)
    if (
      !result &&
      !this.requests.has(key) &&
      (urgent || (this.loads < 2 && this.loading < 2)) &&
      this.assets.manifest[name]
    ) {
      this.requests.add(key)
      this.loads++
      this.loading++
      void this.assets
        .load(name, level)
        .then((data) => this.cache.set(key, data))
        .catch((error) => console.warn('Visual unavailable', name, error))
        .finally(() => {
          this.loading--
        })
    }
    return result
  }
  private syncHero(alpha: number, dt: number, night: boolean, flash: number) {
    const { game, root } = this
    const { car, walker, transition, transitionT, driving, side } = game
    const shirt = game.progress.shirt || ''
    if (shirt !== this.shirt) {
      const tint = new T.Color(shirt || '#ffffff')
      this.player.tint.set(tint.r, tint.g, tint.b, shirt ? 1 : 0)
      this.shirt = shirt
    }
    if (this.model !== car.model) {
      const next = this.asset(car.model, 0, true)
      if (next) {
        const rig = this.vehicles.get(car.model) ?? new Vehicle(next.scene, true)
        this.vehicles.set(car.model, rig)
        this.vehicles.get(this.model)!.root.removeFromParent()
        root.add(rig.root)
        this.model = car.model
        this.look = ''
      }
    }
    const rig = this.vehicles.get(this.model)!
    const upgrades = game.progress.garage[this.model]
    const appearance = [this.model, upgrades?.paint, upgrades?.rims].join('/')
    if (appearance !== this.look) {
      rig.style(upgrades?.paint || '', upgrades?.rims || '')
      this.look = appearance
    }
    const pose = mixPose(car.previous, car.pose, alpha)
    if (!game.sinking) this.shadow(pose, this.model)
    place(root, pose, 0.012 + car.elevation + car.bounce * 0.34 - Math.min(2, game.sinking * 0.79))
    root.rotation.x = car.pitch + Math.min(0.39, game.sinking * 0.18)
    root.rotation.z = car.roll
    const light = (car.lights || night || this.view.state.title) && car.hp > 0
    const front = this.assets.manifest[this.model].colliders[0]?.min[2] ?? -2.35
    for (const lamp of this.headlights) {
      lamp.position.z = front - 0.18
      lamp.position.y = this.model === 'bus' || this.model === 'truck' ? 1.15 : 0.77
      lamp.intensity = light ? 136 : 0
    }
    rig.animate(
      car.spin,
      car.steer,
      light,
      car.braking,
      car.speed < -0.42,
      this.model === 'ccpd' && car.lights ? flash : 0,
    )
    if (rig.door.L) rig.door.L.rotation.y = side === 'L' ? -game.door * 1.12 : 0
    if (rig.door.R) rig.door.R.rotation.y = side === 'R' ? game.door * 1.12 : 0
    rig.damage(car.hp, car.steer, this.pieces, this.view.scene)
    const human = this.player.root
    if (driving || transition) {
      if (human.parent !== root) root.add(human)
      const scale = this.model === 'racer' ? 0.75 : 0.94
      const progress = transition === 'enter' ? transitionT : transition === 'exit' ? 1 - transitionT : 1
      const seated = T.MathUtils.smoothstep(progress, 0.07, 0.94)
      human.scale.setScalar(1 + (scale - 1) * seated)
      human.position.copy(rig.exits[side]).lerp(rig.seat, seated)
      human.position.y -= 0.95 * scale * seated
      human.rotation.set(0, 0, 0)
      if (transition) this.player.animate(transition + '_' + side, dt, 1, 0, transitionT)
      else this.player.animate('drive', dt)
    } else {
      if (human.parent !== this.view.scene) this.view.scene.add(human)
      human.scale.setScalar(1)
      place(human, mixPose(walker.previous, walker.pose, alpha), walker.y)
      if (walker.grounded) this.shadow(walker.pose)
      const clip =
        walker.water > 0.4 ? 'swim' : game.aiming && walker.actionTime <= 0 ? 'aim' : walker.animation
      const rate =
        clip === 'walk'
          ? walker.speed / 1.7
          : clip === 'jog'
            ? walker.speed / 4.3
            : clip === 'sprint'
              ? walker.speed / 7.2
              : 1
      this.player.animate(clip, dt, Math.max(0.62, rate))
    }
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const piece = this.pieces[i],
        node = piece.node
      piece.age += dt
      piece.velocity.y -= dt * 9.81
      if (node.position.y > 0.12) {
        node.position.addScaledVector(piece.velocity, dt)
        node.rotateX(dt * 4.1)
        node.rotateZ(dt * 3.2)
      } else node.position.y = 0.12
      if (piece.age > 4) {
        node.removeFromParent()
        this.pieces.splice(i, 1)
      }
    }
  }
  private batch(key: string, p: Pose, id: number, ped = false) {
    let batch = this.batches.get(key)
    if (!batch) {
      const ready = this.asset(key, 2)
      if (!ready) return
      batch = instances(this.view.scene, ready)
      this.batches.set(key, batch)
    }
    if (batch.count >= batch.instanceMatrix.count) return
    place(this.temp, p, ped ? 0.006 : 0.015)
    this.temp.scale.setScalar(ped ? 0.96 + ((id * 13) % 11) * 0.008 : 1)
    this.temp.updateMatrix()
    batch.setMatrixAt(batch.count, this.temp.matrix)
    batch.setColorAt(batch.count, ped ? neutral : paints[id % paints.length])
    batch.count++
  }
  // The camera follows the player after sync. Leave room around its last
  // frustum for one frame of motion, nearby shadows and headlight cones.
  // Reuse the rows and compute distance once per actor, before sorting.
  private select(rows: ReadonlyMap<number, { p: Pose }>, radius: number) {
    const eye = this.view.camera.position
    const list = this.visible
    list.length = 0
    rows.forEach(({ p }, id) => {
      const distance = Math.sqrt((eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + (eye.y - 1) ** 2)
      this.bounds.center.set(p.x, 1, p.z)
      this.bounds.radius = radius + distance * 0.15
      if (this.cull && !this.frustum.intersectsSphere(this.bounds)) return
      const row = (this.candidates[list.length] ??= { id, distance })
      row.id = id
      row.distance = distance
      list.push(row)
    })
    return list.sort((a, b) => a.distance - b.distance)
  }
  private pedestrians(alpha: number, dt: number, low: boolean) {
    const { pop } = this.game
    const seen = this.seen
    seen.clear()
    const t = (alpha + (pop.tickNo % 2 ? 0 : 1)) * 0.5
    let created = 0
    for (const { id, distance: d } of this.select(pop.people.rows, 5)) {
      const ped = pop.people.rows.get(id)!
      const p = mixPose(ped.prev, ped.p, t)
      this.shadow(p)
      const near = d < (low ? 21 : 48) && seen.size < (low ? 5 : 17)
      let current = this.walkers.get(id)
      const pool = this.extras.get(ped.skin)
      const data = near && (current || pool?.length || created < 2) ? this.asset(ped.skin, 0) : undefined
      if (!data) {
        this.batch(ped.skin, p, id, true)
        continue
      }
      seen.add(id)
      if (!current) {
        if (!pool?.length) created++
        const rig = pool?.pop() ?? new Performer(data)
        rig.tint.set(0.71 + 0.54 * ped.offset, 1.19 - 0.38 * ped.offset, 0.77 + (id % 7) * 0.077, 0)
        this.view.scene.add(rig.root)
        current = { skin: ped.skin, rig }
        this.walkers.set(id, current)
      }
      const { rig } = current
      place(rig.root, p, 0.008)
      rig.root.scale.setScalar(0.96 + ((id * 13) % 11) * 0.008)
      rig.animate(
        ped.state,
        dt,
        ped.state === 'walk' ? ped.speed / 1.4 : 1,
        d < 18 ? 0 : d < 30 ? 1 / 24 : 1 / 12,
      )
    }
    for (const [id, { rig, skin }] of this.walkers) {
      if (seen.has(id)) continue
      rig.root.removeFromParent()
      rig.recycle()
      const pool = this.extras.get(skin) ?? []
      pool.push(rig)
      this.extras.set(skin, pool)
      this.walkers.delete(id)
    }
  }
  private fleet(alpha: number, dt: number, low: boolean, night: boolean, flash: number) {
    const { pop, target } = this.game
    const seen = this.seen
    seen.clear()
    this.beams.count = 0
    let created = false
    for (const { id, distance: d } of this.select(pop.cars.rows, night ? 15 : 9)) {
      const v = pop.cars.rows.get(id)!
      const p = mixPose(v.prev, v.p, alpha)
      this.shadow(p, v.kind)
      const near = (d < (low ? 12 : 29) || (v.police && d < 64)) && seen.size < (low ? 2 : 6)
      let current = this.traffic.get(id)
      const pool = this.pool.get(v.kind)
      const data = near && (current || pool?.length || !created) ? this.asset(v.kind, 1) : undefined
      if (data) {
        seen.add(id)
        if (!current) {
          if (!pool?.length) created = true
          const car = pool?.pop() ?? new Vehicle(data.scene)
          this.view.scene.add(car.root)
          current = { kind: v.kind, car }
          this.traffic.set(id, current)
        }
        const { car } = current
        place(car.root, p)
        car.spin -= (v.speed * dt) / 0.36
        car.animate(
          car.spin,
          T.MathUtils.clamp(wrap(v.p.yaw - v.prev.yaw) * 4, -0.43, 0.43),
          night && !v.park,
          v.choice < -1,
          false,
          v.police ? flash : 0,
        )
      } else this.batch(v.kind, p, id)
      if (night && !v.park && d < 100) {
        const front = this.assets.manifest[v.kind].colliders[0]?.min[2] ?? -2.3
        for (const x of [-0.58, 0.58]) {
          if (this.beams.count >= this.beams.instanceMatrix.count) break
          place(this.temp, p, 0.82)
          this.temp.translateX(x)
          this.temp.translateZ(front - 0.09)
          this.temp.rotation.x = -0.091
          this.temp.scale.set(0.91, 0.61, 8.3)
          this.temp.updateMatrix()
          this.beams.setMatrixAt(this.beams.count++, this.temp.matrix)
        }
      }
    }
    this.beams.visible = this.beams.count > 0
    if (this.beams.visible) this.beams.instanceMatrix.needsUpdate = true
    for (const [id, { car, kind }] of this.traffic) {
      if (seen.has(id)) continue
      car.root.removeFromParent()
      const pool = this.pool.get(kind) ?? []
      pool.push(car)
      this.pool.set(kind, pool)
      this.traffic.delete(id)
    }
    if (target && !this.target) {
      const data = this.asset('sedan', 1, true)
      if (data) {
        this.target = new Vehicle(data.scene)
        this.target.style('#d0d5d8', '')
        this.view.scene.add(this.target.root)
      }
    }
    if (this.target) {
      this.target.root.visible = !!target
      if (target) {
        place(this.target.root, target)
        this.target.spin -= 27 * dt
        this.target.animate(this.target.spin, 0, night, false, false, 0)
      }
    }
  }
  private helicopter() {
    const { heli, time } = this.game.pop
    if (heli && !this.heli) {
      const data = this.asset('helicopter', 0, true)
      if (data) {
        this.heli = data.scene.clone()
        rigShadows(this.heli)
        this.view.scene.add(this.heli)
      }
    }
    if (!this.heli) return
    this.heli.visible = !!heli
    this.search.intensity = heli ? 2450 : 0
    if (!heli) return
    place(this.heli, heli, 23 + Math.sin(time * 1.4))
    this.heli.rotation.x = -0.076
    const rotor = this.heli.getObjectByName('rotor'),
      tail = this.heli.getObjectByName('tail_rotor')
    if (rotor) rotor.rotation.y = time * 29
    if (tail) tail.rotation.x = time * 37
    this.search.position.copy(this.heli.position)
    const target = this.game.pose
    this.search.target.position.set(target.x, 0, target.z)
  }
  setCinematic(active: boolean) {
    this.player.root.visible = !active
  }
  sync(alpha: number, dt: number) {
    const low = this.view.state.preset === 'Low'
    const { hour, weather } = this.view.state
    const night = hour < 6.4 || hour > 17.8 || weather === 'thunderstorm' || weather === 'fog'
    const flash = this.game.reduce ? 1 : Math.sign(Math.sin(this.game.pop.time * 18))
    const camera = this.view.camera
    this.cull = this.epoch === this.game.epoch && this.player.root.visible && !this.view.state.photo
    this.epoch = this.game.epoch
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.projection, camera.coordinateSystem, camera.reversedDepth)
    this.loads = 0
    this.shadows.count = 0
    for (const batch of this.batches.values()) batch.count = 0
    this.syncHero(alpha, dt, night, flash)
    this.fleet(alpha, dt, low, night, flash)
    this.pedestrians(alpha, dt, low)
    this.helicopter()
    this.shadows.instanceMatrix.needsUpdate = true
    for (const batch of this.batches.values()) {
      batch.visible = batch.count > 0
      if (!batch.visible) continue
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
  }
}
