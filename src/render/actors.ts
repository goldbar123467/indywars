import * as T from 'three/webgpu'
import { mix, positionLocal, smoothstep, uniform, uv, vec3, vertexColor } from 'three/tsl'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { Game } from '../gameplay/game'
import { mixPose, wrap, type Pose } from '../gameplay/drive'
import type { Assets } from '../world/assets'
import { dist } from '../world/graph'
import type { Model } from '../physics/car'
import type { View } from './view'

function place(node: T.Object3D, p: Pose, y = 0.015) {
  node.position.set(p.x, y, p.z)
  node.rotation.set(0, p.yaw, 0, 'YXZ')
}
function rigShadows(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj.name.startsWith('COL_')) obj.visible = false
    if (obj instanceof T.Mesh) {
      obj.castShadow = obj.receiveShadow = true
      if (obj instanceof T.SkinnedMesh) obj.frustumCulled = false
    }
  })
}
function surface(base: T.MeshStandardMaterial) {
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
  tint = uniform(new T.Vector3(1, 1, 1))
  constructor(private source: GLTF) {
    this.root = clone(source.scene)
    rigShadows(this.root)
    this.root.traverseVisible((obj) => {
      if (!(obj instanceof T.SkinnedMesh) || Array.isArray(obj.material)) return
      const mat = surface(obj.material as T.MeshStandardMaterial)
      const torso = smoothstep(0.75, 0.91, positionLocal.y).mul(
        smoothstep(1.28, 1.46, positionLocal.y).oneMinus(),
      )
      mat.colorNode = mix(vec3(1), this.tint, torso)
      obj.material = mat
    })
    this.mixer = new T.AnimationMixer(this.root)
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
    } else if (interval > this.elapsed) return
    this.active.timeScale = rate
    this.active.paused = normalized !== undefined
    if (normalized !== undefined) this.active.time = this.active.getClip().duration * normalized
    this.mixer.update(this.elapsed)
    this.elapsed = 0
  }
}

type EffectPiece = { node: T.Object3D; velocity: T.Vector3; age: number }
class Vehicle {
  readonly root: T.Group
  readonly wheel: T.Object3D[] = []
  readonly door: Partial<Record<'L' | 'R', T.Object3D>> = {}
  readonly seat: T.Vector3
  readonly exits: Record<'L' | 'R', T.Vector3>
  readonly lamps = new Map<string, T.MeshStandardNodeMaterial>()
  private tint = uniform(new T.Color(0xffffff))
  private dent = uniform(0)
  private damageSide = uniform(1)
  private paint?: T.MeshStandardNodeMaterial
  private stock = new T.Color()
  private fractured = new Set<T.Object3D>()
  spin = 0
  constructor(source: T.Group, hero = false) {
    const root = (this.root = source.clone())
    rigShadows(root)
    const pos = (name: string, x: number, y: number, z: number) =>
      root.getObjectByName(name)?.position.clone() ?? new T.Vector3(x, y, z)
    this.seat = pos('seat_driver', -0.41, 0.52, 0.05)
    this.exits = { L: pos('exit_L', -1.84, 0, 0), R: pos('exit_R', 1.84, 0, 0) }
    const materials = new Map<string, T.MeshStandardNodeMaterial>()
    const nose = positionLocal.z.negate().sub(1.18).max(0)
    const offset = positionLocal.x.sub(this.damageSide.mul(0.42))
    const impact = smoothstep(0.15, 1.68, offset.abs()).oneMinus().mul(this.dent).mul(nose)
    const wrinkle = positionLocal.x.mul(19).sin().mul(0.064).add(0.092)
    const modified = positionLocal.add(vec3(0, impact.mul(wrinkle), impact.mul(0.332)))
    root.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || Array.isArray(obj.material)) return
      const input = obj.material as T.MeshStandardMaterial
      const key =
        input.name +
        (hero && (obj.name === 'body' || obj.parent?.name === 'body')
          ? '_panel'
          : hero && obj.name.startsWith('wheel_')
            ? '_wheel'
            : '')
      let shader = materials.get(key)
      if (!shader) {
        shader = surface(input)
        if (input.name === 'CC_Paint') {
          this.paint = shader
          this.stock.copy(shader.color)
          shader.metalness = 0.32
        }
        if (key.endsWith('_panel')) shader.positionNode = modified
        if (input.name.startsWith('EMIS_')) this.lamps.set(input.name, shader)
        if (hero && obj.name.startsWith('wheel_')) {
          const tint = mix(
            vec3(1),
            this.tint,
            smoothstep(0.19, 0.264, positionLocal.yz.length()).oneMinus(),
          )
          shader.colorNode = tint.mul(vertexColor().rgb)
          shader.vertexColors = false
        }
        materials.set(key, shader)
      }
      obj.material = shader
    })
    for (const name of ['FL', 'FR', 'RL', 'RR']) {
      const wheel = root.getObjectByName('wheel_' + name)
      if (wheel) this.wheel.push(wheel)
    }
    for (const side of ['L', 'R'] as const) this.door[side] = root.getObjectByName('door_' + side)
  }
  style(color: string, rims: string) {
    const paint = color ? this.paint?.color.set(color) : this.paint?.color.copy(this.stock)
    if (paint)
      this.root.getObjectByName('body')?.traverse((obj) => {
        if (obj instanceof T.Mesh && obj.material.name === 'CC_Paint') obj.material.color.copy(paint)
      })
    this.tint.value.set(rims || '#ffffff')
  }
  animate(spin: number, steer: number, light: boolean, stop: boolean, reverse: boolean, siren: number) {
    for (let i = 0; i < this.wheel.length; i++)
      this.wheel[i].rotation.set(spin, i < 2 ? steer : 0, 0, 'YXZ')
    for (const [name, material] of this.lamps) {
      material.emissiveIntensity =
        name === 'EMIS_head'
          ? light
            ? 3.65
            : 0
          : name === 'EMIS_tail'
            ? stop
              ? 4.2
              : light
                ? 0.86
                : 0.14
            : name === 'EMIS_reverse'
              ? reverse
                ? 2.9
                : 0
              : name === 'EMIS_siren_R'
                ? siren < 0
                  ? 6
                  : 0
                : name === 'EMIS_siren_B'
                  ? siren > 0
                    ? 6
                    : 0
                  : 0
    }
  }
  damage(hp: number, side: number, pieces: EffectPiece[], scene: T.Scene) {
    if (hp > 98) {
      this.dent.value = 0
      this.fractured.clear()
    }
    if (hp < 80 && !this.dent.value) this.damageSide.value = Math.sign(side) || 1
    this.dent.value = T.MathUtils.clamp((82 - hp) / 72, 0, 1)
    const hood = this.root.getObjectByName('hood'),
      trunk = this.root.getObjectByName('trunk')
    if (hood) hood.rotation.x = this.dent.value * 0.174
    if (trunk) trunk.rotation.x = -this.dent.value * 0.079
    const parts = [
      this.root.getObjectByName('bumper_F'),
      this.root.getObjectByName('bumper_R'),
      hood,
      this.door.R,
    ]
    for (const [i, part] of parts.entries()) {
      if (!part) continue
      part.visible = hp >= [43, 26, 20, 15][i]
      if (!part.visible && !this.fractured.has(part)) {
        this.fractured.add(part)
        const node = part.clone()
        node.visible = true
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
}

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
  private tone = new T.Color()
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
    if (!result && !this.requests.has(key) && (urgent || this.loads < 2) && this.assets.manifest[name]) {
      this.requests.add(key)
      this.loads++
      void this.assets
        .load(name, level)
        .then((data) => this.cache.set(key, data))
        .catch((error) => console.warn('Visual unavailable', name, error))
    }
    return result
  }
  private syncHero(alpha: number, dt: number, night: boolean, flash: number) {
    const { game, root } = this
    const { car, walker, transition, transitionT, driving, side } = game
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
    const tint = ped ? 0xfafafa : [0xffffff, 0xf5af86, 0xb0c4de, 0xc1ccd1, 0xefdbbf][id % 5]
    batch.setColorAt(batch.count, this.tone.set(tint))
    batch.count++
  }
  private pedestrians(alpha: number, dt: number, low: boolean) {
    const { pop } = this.game
    const seen = new Set<number>()
    const eye = this.view.camera.position
    const people = [...pop.people.rows].sort((a, b) => dist(eye, a[1].p) - dist(eye, b[1].p))
    for (const [id, ped] of people) {
      const p = mixPose(ped.prev, ped.p, (alpha + (pop.tickNo % 2 ? 0 : 1)) * 0.5)
      this.shadow(p)
      const d = dist(this.view.camera.position, p)
      const near = d < (low ? 21 : 48) && seen.size < (low ? 5 : 17)
      const data = near ? this.asset(ped.skin, 0) : undefined
      if (!data) {
        this.batch(ped.skin, p, id, true)
        continue
      }
      seen.add(id)
      let current = this.walkers.get(id)
      if (!current) {
        const rig = this.extras.get(ped.skin)?.pop() ?? new Performer(data)
        rig.tint.value.set(0.71 + 0.54 * ped.offset, 1.19 - 0.38 * ped.offset, 0.77 + (id % 7) * 0.077)
        this.view.scene.add(rig.root)
        current = { skin: ped.skin, rig }
        this.walkers.set(id, current)
      }
      const { rig } = current
      place(rig.root, p, 0.008)
      rig.root.scale.setScalar(0.96 + ((id * 13) % 11) * 0.008)
      rig.animate(ped.state, dt, ped.state === 'walk' ? ped.speed / 1.4 : 1, d < 18 ? 0 : 1 / 12)
    }
    for (const [id, { rig, skin }] of this.walkers) {
      if (seen.has(id)) continue
      rig.root.removeFromParent()
      const pool = this.extras.get(skin) ?? []
      pool.push(rig)
      this.extras.set(skin, pool)
      this.walkers.delete(id)
    }
  }
  private fleet(alpha: number, dt: number, low: boolean, night: boolean, flash: number) {
    const { pop, target } = this.game
    const seen = new Set<number>()
    this.beams.count = 0
    const eye = this.view.camera.position
    const cars = [...pop.cars.rows].sort((a, b) => dist(eye, a[1].p) - dist(eye, b[1].p))
    for (const [id, v] of cars) {
      const p = mixPose(v.prev, v.p, alpha)
      this.shadow(p, v.kind)
      const d = dist(this.view.camera.position, p)
      const near = (d < (low ? 12 : 29) || (v.police && d < 64)) && seen.size < (low ? 2 : 6)
      const data = near ? this.asset(v.kind, 1) : undefined
      if (data) {
        seen.add(id)
        let current = this.traffic.get(id)
        if (!current) {
          const car = this.pool.get(v.kind)?.pop() ?? new Vehicle(data.scene)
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
    this.beams.instanceMatrix.needsUpdate = true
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
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
  }
}
