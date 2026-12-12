import * as T from 'three/webgpu'
import { mix, positionGeometry, smoothstep, vec3, vertexColor } from 'three/tsl'
import type { Game } from '../gameplay/game'
import type { Pose } from '../gameplay/drive'
import type { Assets } from '../world/assets'
import { dist, rng, shift, type Edge, type Point } from '../world/graph'
import { green } from '../world/traffic'
import type { View } from './view'

class Instances {
  private mesh: T.InstancedMesh
  private obj = new T.Object3D()
  private index = 0
  constructor(
    scene: T.Scene,
    geometry: T.BufferGeometry,
    material: T.Material,
    capacity: number,
    shadow = false,
  ) {
    const mesh = (this.mesh = new T.InstancedMesh(geometry, material, capacity))
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = shadow
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  add(p: Point, y: number, yaw: number, xScale = 1, yScale = xScale, zScale = xScale, tilt = 0) {
    if (this.index === this.mesh.instanceMatrix.count) return
    this.obj.position.set(p.x, y, p.z)
    this.obj.rotation.set(tilt, yaw, 0, 'YXZ')
    this.obj.scale.set(xScale, yScale, zScale)
    this.obj.updateMatrix()
    this.mesh.setMatrixAt(this.index++, this.obj.matrix)
  }
  finish() {
    this.mesh.count = this.index
    this.mesh.visible = this.index > 0
    if (this.index) this.mesh.instanceMatrix.needsUpdate = true
    this.index = 0
  }
}

function signalLight(go: boolean) {
  // The mast's lenses are 38 cm apart. The hoods sit above each aperture.
  const p = positionGeometry
  const dx = p.x.sub(3.31).abs().min(p.x.sub(6.144).abs())
  const lens = (height: number) =>
    smoothstep(0.146, 0.156, dx.mul(dx).add(p.y.sub(height).abs().pow(2)).sqrt()).oneMinus()
  const front = smoothstep(0.17, 0.192, p.z.negate())
  const red = lens(6.018).mul(front),
    amber = lens(5.638).mul(front),
    green = lens(5.258).mul(front)
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.65, side: T.DoubleSide })
  m.colorNode = mix(vertexColor().rgb, vec3(0.012, 0.016, 0.021), red.add(amber).add(green))
  m.emissiveNode = go ? vec3(0.17, 4.2, 1.58).mul(green) : vec3(5.5, 0.13, 0.04).mul(red)
  return m
}

function streetFurniture(view: View, assets: Assets, game: Game) {
  const mesh = (name: string) => (assets.streets.getObjectByName(name) as T.Mesh).geometry
  const geometry = mesh('signal_mast')
  const signals = [
    new Instances(view.scene, geometry, signalLight(false), 62),
    new Instances(view.scene, geometry, signalLight(true), 62),
  ]
  const streetMaterial = new T.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.81,
    side: T.DoubleSide,
  })
  const stops = new Instances(view.scene, mesh('stop_sign'), streetMaterial, 56)
  const ramps = new Instances(view.scene, mesh('ramp'), streetMaterial, 12, true)
  const blocks = new Instances(view.scene, mesh('roadblock'), streetMaterial, 2, true)
  const origin = { x: Infinity, z: 0 }
  let nearby: Edge[] = []
  let lastTime = -1
  return () => {
    const eye = view.camera.position,
      low = view.state.preset === 'Low'
    const refresh = dist(eye, origin) > 18
    if (refresh) {
      origin.x = eye.x
      origin.z = eye.z
      const radius = low ? 122 : 206
      nearby = game.net
        .near(eye, radius)
        .filter((e) => (e.b.signal || e.b.stop) && dist(eye, e.b) < radius)
        .sort((a, b) => dist(eye, a.b) - dist(eye, b.b))
        .slice(0, low ? 22 : 62)
      for (const p of game.ramps) if (dist(p, eye) < 350) ramps.add(p, 0.025, p.yaw)
      ramps.finish()
    }
    // Traffic AI and the mast visuals share the same intersection phase function.
    if (refresh || lastTime !== game.pop.time) {
      lastTime = game.pop.time
      for (const edge of nearby) {
        const { b, yaw, road } = edge
        const where = shift(
          { x: b.x, z: b.z, yaw },
          -Math.min(road.width * 0.57 + 1, edge.length * 0.73),
          road.width * 0.5 + 0.52,
        )
        if (b.stop) stops.add(where, 0, yaw + Math.PI)
        else signals[Number(green(game.pop.time, yaw, b))].add(where, 0, yaw + Math.PI)
      }
      for (const batch of signals) batch.finish()
      stops.finish()
    }
    const blockade = game.pop.blocked
    if (blockade) blocks.add(blockade, 0.012, blockade.yaw)
    blocks.finish()
  }
}

function collectibles(view: View, assets: Assets, game: Game) {
  const sheets: Instances[] = []
  const model = assets.barrel.getObjectByName('barrel')!
  model.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const trim = obj.material.name.includes('Reflector')
    const gold = new T.MeshStandardNodeMaterial({
      color: trim ? 0xfff7bf : 0xffae19,
      metalness: 0.76,
      roughness: 0.23,
      emissive: trim ? 0xffd55a : 0xf08806,
      emissiveIntensity: trim ? 1.44 : 0.61,
    })
    sheets.push(new Instances(view.scene, obj.geometry, gold, 50, true))
  })
  const ring = (assets.streets.getObjectByName('ring') as T.Mesh).geometry
  const halos = new Instances(
    view.scene,
    ring,
    new T.MeshBasicNodeMaterial({
      color: new T.Color(1.75, 1.09, 0.14),
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
    }),
    50,
  )
  return (t: number, hide: boolean) => {
    if (!hide)
      for (let i = 0; i < game.gold.length; i++) {
        const p = game.gold[i]
        if (game.progress.gold.includes(i) || dist(view.camera.position, p) > 164) continue
        const wave = game.reduce ? 0 : Math.sin(t * 2.68 + i)
        for (const batch of sheets) batch.add(p, 0.18 + wave * 0.096, game.reduce ? 0 : t * 0.72)
        halos.add(p, 0.048, 0, 0.69 + wave * 0.058)
      }
    for (const batch of sheets) batch.finish()
    halos.finish()
  }
}

function navigation(view: View, assets: Assets, game: Game) {
  const ring = (assets.streets.getObjectByName('ring') as T.Mesh).geometry
  const arrow = (assets.streets.getObjectByName('marker') as T.Mesh).geometry
  const paint = new T.MeshStandardNodeMaterial({
    roughness: 0.3,
    emissiveIntensity: 1.4,
    side: T.DoubleSide,
  })
  const ground = new Instances(view.scene, ring, paint, 2)
  const pointer = new Instances(view.scene, arrow, paint, 1)
  const gateColor = new T.MeshBasicNodeMaterial({
    color: new T.Color(0.15, 1.8, 1.31),
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  })
  const gate = new Instances(view.scene, ring, gateColor, 1)
  let last: Point | undefined,
    yaw = 0
  return (time: number, hide: boolean) => {
    const p = game.destination,
      kind = game.mission?.step?.type
    if (p && !hide && kind !== 'cutsceneShot' && dist(view.camera.position, p) < 300) {
      const race = kind === 'race'
      const tint = game.target ? 0xff6443 : race ? 0x33efce : game.mission ? 0xffbe34 : 0x3bbcff
      paint.color.set(tint)
      paint.emissive.set(tint)
      const bob = game.reduce ? 0 : Math.sin(time * 3)
      const h = game.target ? 2.86 : race ? 6.37 : 3.2
      pointer.add(p, h + bob * 0.18, game.reduce ? 0 : time, 1.44)
      if (!game.target) ground.add(p, 0.052, 0, (race ? 6.8 : 3.83) + bob * 0.09)
      if (race) {
        if (p !== last) {
          last = p
          yaw = game.net.closest(p).edge.yaw
        }
        gate.add(p, 0.07, yaw, 7.6, 0.92, 6.48, Math.PI / 2)
      }
    }
    pointer.finish()
    ground.finish()
    gate.finish()
  }
}

type Particle = {
  kind: 'smoke' | 'spark' | 'fire' | 'splash'
  p: T.Vector3
  v: T.Vector3
  size: number
  ttl: number
  life: number
}
function effects(view: View, assets: Assets, game: Game) {
  const geometry = (assets.streets.getObjectByName('particle') as T.Mesh).geometry
  const batch = (r: number, g: number, b: number, opacity: number, add: boolean) =>
    new Instances(
      view.scene,
      geometry,
      new T.MeshBasicNodeMaterial({
        color: new T.Color(r, g, b),
        transparent: true,
        opacity,
        depthWrite: false,
        blending: add ? T.AdditiveBlending : T.NormalBlending,
      }),
      112,
    )
  const clouds = {
    smoke: batch(0.075, 0.081, 0.094, 0.31, false),
    spark: batch(5, 2.41, 0.56, 0.96, true),
    fire: batch(2.9, 0.54, 0.033, 0.82, true),
    splash: batch(0.32, 0.58, 0.77, 0.36, true),
  }
  const random = rng(1988),
    active: Particle[] = []
  let interval = 0,
    epoch = game.epoch
  function particle(
    kind: Particle['kind'],
    p: Point,
    y: number,
    size: number,
    speed: number,
    up: number,
    life: number,
  ) {
    if (active.length >= 206) return
    const a = random() * Math.PI * 2
    active.push({
      kind,
      p: new T.Vector3(p.x, y, p.z),
      v: new T.Vector3(speed * Math.sin(a), up, speed * Math.cos(a)),
      size,
      ttl: life,
      life,
    })
  }
  function burst(p: Pose, water = false) {
    const blast = game.wreck > 1
    const origin = blast ? p : shift(p, 1.61)
    const count = (blast ? 64 : 18) * view.state.particles
    for (let i = 0; i < count; i++) {
      const size = 0.063 + random() * 0.16
      particle(
        water ? 'splash' : 'spark',
        origin,
        0.67,
        water ? 0.36 : size,
        1.3 + random() * (blast ? 9 : 5),
        random() * 5,
        0.31 + random() * 0.48,
      )
      if (blast && i % 2 === 0)
        particle(
          'fire',
          origin,
          0.84,
          1.16 + random(),
          random() * 5,
          2 + random() * 5,
          0.66 + random() * 0.44,
        )
    }
  }
  game.events.on('impact', (p) => burst(p))
  game.events.on('sound', (s) => {
    if (s === 'splash') burst(game.pose, true)
  })
  return (dt: number) => {
    if (epoch !== game.epoch || !view.state.effects.particles) {
      active.length = 0
      epoch = game.epoch
    }
    const { car } = game
    const intensity = view.state.effects.particles ? view.state.particles : 0
    interval += dt * intensity
    if (interval > 0.047) {
      interval = 0
      if (car.hp < 56 && !game.sinking) {
        const hood = shift(car.pose, 1.29 + random() * 0.61, random() * 0.68 - 0.34)
        const front = car.elevation + 1.09
        particle(
          'smoke',
          hood,
          front,
          0.64 + random() * 0.52,
          0.42,
          0.91 + random() * 1.2,
          1.48 + random() * 0.94,
        )
        if (game.wreck > 0 && game.wreck < 2.36) {
          for (let i = 0; i < 3; i++)
            particle(
              'fire',
              hood,
              front,
              0.4 + random() * 0.48,
              0.38,
              1.18 + random() * 1.58,
              0.29 + random() * 0.42,
            )
        }
      }
      if (
        game.driving &&
        Math.abs(car.speed) > 9 &&
        car.elevation < 0.08 &&
        (car.wet || car.slip > 2.1)
      ) {
        for (const x of [-0.86, 0.86])
          particle(car.wet ? 'splash' : 'smoke', shift(car.pose, -1.51, x), 0.16, 0.38, 0.68, 0.84, 0.45)
      }
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const item = active[i]
      item.ttl -= dt
      if (item.ttl <= 0 || item.p.y < 0) {
        active[i] = active[active.length - 1]
        active.pop()
        continue
      }
      const f = item.ttl / item.life
      const size = item.size * (item.kind === 'smoke' ? Math.sin(Math.PI * f) * 1.31 : f)
      if (item.kind === 'spark' || item.kind === 'splash') item.v.y -= dt * 9.8
      item.p.addScaledVector(item.v, dt)
      clouds[item.kind].add(
        item.p,
        item.p.y,
        i + item.ttl,
        size,
        item.kind === 'fire' ? size * 2 : size,
        item.kind === 'spark' ? size * 3 : size,
      )
    }
    for (const pool of Object.values(clouds)) pool.finish()
  }
}

export class Markers {
  private updateTraffic: () => void
  private updateGold: (time: number, hide: boolean) => void
  private updateGoal: (time: number, hide: boolean) => void
  private updateEffects: (dt: number) => void
  constructor(
    private view: View,
    assets: Assets,
    private game: Game,
  ) {
    this.updateTraffic = streetFurniture(view, assets, game)
    this.updateGold = collectibles(view, assets, game)
    this.updateGoal = navigation(view, assets, game)
    this.updateEffects = effects(view, assets, game)
  }
  sync(dt: number) {
    const t = this.game.pop.time
    const hidden =
      this.view.state.photo || this.game.pop.empty || this.game.mission?.step?.type === 'cutsceneShot'
    this.updateTraffic()
    this.updateGold(t, hidden)
    this.updateGoal(t, hidden)
    this.updateEffects(dt)
  }
}
