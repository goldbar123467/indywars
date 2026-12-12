import type R from '@dimforge/rapier3d-compat'
import { EventsBus } from '../core/events'
import { idle, type Drive, type Input } from '../core/input'
import { fresh, stock, type Snapshot, type Settings } from '../core/save'
import { Car, STEP, type Model } from '../physics/car'
import { Walker } from '../physics/walker'
import { Network, point, angle, shift, rng, along, dist, type Point } from '../world/graph'
import type { Assets, MapData } from '../world/assets'
import { move, Population } from '../world/traffic'
import { start, wrap, type Pose } from './drive'
import { at, names, type Place } from './locations'
import { Heat } from './heat'
import { jobs, Mission, type Job } from './missions'
import tuning from './vehicles.json'
import { Crowd } from '../crowd'
import { Universe } from '../universe'
const stopped = { ...idle, brake: true }
const atRoad: Place[] = [
  'state',
  'stadium',
  'hoops',
  'tower',
  'rail',
  'canal',
  'ramp',
  'west',
  'east',
  'north',
  'south',
  'market',
  'library',
  'viaduct',
  'bridge',
  'indy',
  'monon',
]
const facing = (p: Point, yaw: number): Pose => ({ x: p.x, z: p.z, yaw })
const routePoints: Place[] = ['market', 'hoops', 'south', 'stadium', 'state', 'indy']
const modes = ['Melee', 'Pulse', 'Burst']
export class Game {
  events = new EventsBus()
  heat = new Heat()
  car: Car
  walker: Walker
  net: Network
  map: MapData
  pop: Population
  crowd: Crowd
  universe: Universe
  progress = fresh()
  driving = true
  waypoint: Point | null = null
  path: Point[] = []
  mission: Mission | null = null
  jobs: Job[]
  target: Pose | null = null
  private trail: Point[] = []
  private checkpoint = { ...start }
  private endpoint: Point | null = null
  private lastStep = -1
  private nearTimer = 0
  gold: Point[] = []
  ramps: Pose[] = []
  private launch = -1
  private lastCrash = 0
  private lastBump = 0
  private attacks = 0
  private cooldown = 0
  private water = 0
  private lastPosition: Pose = { ...start }
  private footfall = 0
  private boundary = 0
  private lastSave = 0
  transition: 'enter' | 'exit' | '' = ''
  transitionT = 0
  side: 'L' | 'R' = 'L'
  aiming = false
  wreck = 0
  sinking = 0
  reduce = false
  failed = ''
  banner = ''
  private bannerTime = 0
  ammo = 90
  mode = modes[0]
  epoch = 0
  get pose() {
    return this.driving ? this.car.pose : this.walker.pose
  }
  get door() {
    return Math.sin(this.transitionT * Math.PI)
  }
  get destination() {
    return this.endpoint ?? this.waypoint
  }
  get objective() {
    return this.mission?.step?.text ?? (this.waypoint ? 'Waypoint' : '')
  }
  constructor(
    readonly assets: Assets,
    readonly world: R.World,
    readonly input: Input,
  ) {
    const { map, manifest } = assets
    this.map = map
    this.net = new Network(map)
    this.car = new Car(world, manifest.coupe.colliders[0])
    this.walker = new Walker(world)
    this.pop = new Population(this.net, world, manifest, this.heat, this.events)
    const lap = map.oval.filter((_, i, a) => i !== 0 && (i % 6 === 1 || i === a.length - 1)).map(point)
    this.jobs = jobs(
      lap,
      routePoints.map((k) => this.goal(k)),
    )
    this.crowd = new Crowd(this)
    this.universe = new Universe(this)
    const random = rng(500)
    const central = this.net.near(start, 480).filter((e) => e.length > 13 && dist(e.a, start) < 490)
    this.gold.push({ x: -3.7, z: 79 }, { x: 57.5, z: 3 })
    for (let i = 2; i < 50; i++) {
      const arr = i < 10 ? central : this.net.edges
      for (let n = 0; n < 200; n++) {
        const e = arr[Math.floor(random() * arr.length)]
        if (e.length < 8 || e.road.class.includes('motorway')) continue
        const p = along(e, e.length * 0.48, 0)
        if (this.gold.some((o) => dist(o, p) < 45)) continue
        this.gold.push(p)
        break
      }
    }
    for (const place of [
      'east',
      'stadium',
      'ramp',
      'lake',
      'ripple',
      'west',
      'north',
      'bridge',
      'monon',
      'viaduct',
    ] as Place[]) {
      const { edge, s } = this.net.closest(at(place))
      this.ramps.push(along(edge, s, 0))
    }
    this.events.on('crime', (n) => {
      let seen = false
      for (const c of this.pop.cars)
        if (!c.park && dist(c.p, this.pose) < 35) {
          seen = true
          break
        }
      if (!seen)
        for (const p of this.pop.people)
          if (dist(p.p, this.pose) < 30 && this.pop.visible(p.p, this.pose)) {
            seen = true
            break
          }
      this.heat.report(n, this.pose, seen)
    })
  }
  goal(k: Place) {
    return atRoad.includes(k) ? this.net.closest(at(k)).p : at(k)
  }
  message(s: string) {
    this.events.emit('message', s)
  }
  configure(model: Model) {
    const spec = this.assets.manifest[model]
    this.car.configure(model, spec.colliders.find((c) => c.name === 'COL_chassis') ?? spec.colliders[0])
    const { engine, tires, brakes } = this.progress.garage[model] ?? stock()
    Object.assign(this.car, { engine, tires, brakes })
  }
  reset(p: Pose) {
    this.pop.clear()
    this.car.reset(p)
    this.car.hp = 100
    this.car.lights = false
    this.walker.body.setEnabled(false)
    this.driving = true
    this.transition = ''
    this.transitionT = 0
    this.launch = -1
    this.water = this.sinking = this.wreck = this.lastCrash = this.lastBump = this.cooldown = 0
    this.failed = this.banner = ''
    this.bannerTime = 0
    this.lastPosition = p
    this.heat.set(0, p)
    this.input.clear()
    this.input.onFoot = false
    this.aiming = false
    this.crowd.reset()
    this.epoch++
  }
  load(save: Snapshot) {
    this.abandon()
    this.progress = structuredClone(save.progress)
    this.configure(save.model)
    this.reset(save.car)
    this.car.hp = Math.max(1, save.hp)
    this.ammo = 90
    this.mode = modes[0]
    this.waypoint = null
    this.path = []
    this.universe.reset()
    if (save.onFoot) this.walk(save.onFoot)
  }
  snapshot(hour: number, weather: string, season: string): Snapshot {
    return {
      version: 2,
      car: this.car.pose,
      model: this.car.model,
      time: Date.now(),
      progress: this.progress,
      onFoot: this.driving ? null : this.pose,
      hp: this.car.hp,
      hour,
      weather,
      season,
    }
  }
  travel(k: Place) {
    if (this.mission || this.heat.level) {
      this.message('Finish your job or lose the patrols first')
      return
    }
    const p = this.goal(k)
    this.reset(k === 'speedway' ? facing(p, Math.PI) : this.net.closest(p).p)
    this.waypoint = null
    this.message(names[k])
  }
  walk(p: Pose) {
    this.walker.place(p)
    this.input.clear()
    this.input.onFoot = true
    this.input.orbit = p.yaw
    this.driving = false
  }
  nearCar() {
    const p = this.pose
    let d = dist(this.car.pose, p)
    let nearest: ReturnType<Population['driver']> | null = null
    for (const v of this.pop.cars)
      if (v.speed < 4 && dist(v.p, p) < d) {
        d = dist(v.p, p)
        nearest = v
      }
    return { d, nearest }
  }
  get service() {
    if (dist(this.pose, at('shop')) < 24) return 'shop'
    if (dist(this.pose, at('garage')) < 28) return 'garage'
    if (dist(this.pose, at('pit')) < 22) return 'pit'
    return ''
  }
  get prompt() {
    if (this.transition || this.banner) return ''
    if (this.service && Math.abs(this.car.speed) < 3)
      return this.service === 'shop'
        ? 'E   Respray  ·  $200'
        : this.service === 'pit'
          ? 'E   Take the Vortex 500'
          : 'E   Visit Kit’s Garage'
    if (!this.driving) {
      const { nearest, d } = this.nearCar()
      if (d < 4.2) return 'F   Enter ' + tuning[nearest?.kind ?? this.car.model].name
    }
    return this.crowd.prompt || this.universe.prompt || ''
  }
  interact() {
    if (Math.abs(this.car.speed) < 3 && this.service) {
      if (this.service === 'garage') return 'garage'
      if (this.service === 'shop') {
        this.upgrade('respray')
        return
      }
      this.ride('racer', true)
      return
    }
    if (!this.crowd.interact() && !this.universe.interact())
      this.message('J   Browse jobs     M   City map')
  }
  toggle() {
    if (this.transition || this.wreck || this.sinking) return
    const c = this.car
    if (this.driving) {
      if (Math.abs(c.speed) > 4 || c.elevation > 0.3) {
        this.message('Slow down to get out')
        return
      }
      this.side = this.pop.visible(c.pose, shift(c.pose, 0, -2.1)) ? 'L' : 'R'
      this.transition = 'exit'
    } else {
      const { d, nearest: v } = this.nearCar()
      if (d > 4.2) {
        this.message('Move closer to a stopped vehicle')
        return
      }
      if (v) {
        this.pop.remove(v)
        this.pop.driver(c.pose, c.model, true)
        this.configure(v.kind)
        c.reset(v.p)
        c.hp = 100
        if (!v.park) {
          const n = this.pop.person(shift(v.p, 0, -2), v.edge, v.s, -1)
          n.state = 'flee'
          n.timer = 6
          this.events.emit('crime', v.police ? 2 : 1)
        } else this.events.emit('crime', 1)
      }
      this.side =
        dist(this.pose, shift(c.pose, 0, -1)) < dist(this.pose, shift(c.pose, 0, 1)) ? 'L' : 'R'
      this.transition = 'enter'
      this.walker.body.setEnabled(false)
    }
    this.transitionT = 0
    this.events.emit('sound', 'door')
  }
  advanceDoor() {
    this.transitionT = Math.min(1, this.transitionT + STEP / 0.76)
    if (this.transitionT < 1) return
    if (this.transition === 'exit') {
      const c = this.car
      const h = this.assets.manifest[c.model].colliders[0].max[0]
      this.walk(shift(c.pose, 0, (this.side === 'L' ? -1 : 1) * (h + 0.85)))
    } else {
      this.driving = true
      this.input.clear()
      this.input.onFoot = false
      this.message(tuning[this.car.model].name)
    }
    this.transition = ''
    this.transitionT = 0
    this.events.emit('sound', 'door')
  }
  ride(model: Model, free = false) {
    if (!free && !this.progress.garage[model]) return
    const p = this.service === 'pit' ? facing(at('speedway'), Math.PI) : this.car.pose
    this.configure(model)
    this.reset(p)
    this.message(tuning[model].name)
  }
  store() {
    if (!this.driving) {
      this.message('Bring a vehicle to the garage')
      return
    }
    this.progress.garage[this.car.model] ??= stock()
    this.events.emit('autosave', true)
    this.message(tuning[this.car.model].name + ' stored')
  }
  upgrade(key: string, value = '') {
    const c = this.car,
      s = this.progress
    if (!this.driving) {
      this.message('Get into your vehicle first')
      return
    }
    const price =
      key === 'repair' ? 100 : key === 'respray' ? 200 : key === 'paint' || key === 'rims' ? 0 : 350
    if (price > s.cash) {
      this.message('Not enough cash')
      return
    }
    const u = (s.garage[c.model] ??= stock())
    if (key === 'engine' || key === 'tires' || key === 'brakes') {
      if (u[key] >= 3) {
        this.message('Already at maximum')
        return
      }
      u[key]++
      c[key] = u[key]
    } else if (key === 'paint' || key === 'rims') u[key] = value
    else if (key === 'repair') c.hp = 100
    else if (key === 'respray') {
      c.hp = 100
      u.paint = this.pop.pick(['#c03821', '#236499', '#147668', '#f8ad19', '#e5ecf5'])
      this.heat.set(0, this.pose)
    } else return
    s.cash -= price
    this.events.emit('sound', 'reward')
    this.message(key === 'respray' ? 'Fresh paint. Heat cleared.' : 'Garage updated')
    this.events.emit('autosave', true)
  }
  unlocked(job: Job) {
    const id = Number(job.id.split('-')[1])
    return (
      job.kind !== 'story' ||
      id === 1 ||
      this.progress.done.includes('story-' + (id - 1)) ||
      this.progress.done.includes(job.id)
    )
  }
  abandon() {
    this.mission = null
    this.failed = ''
    this.target = this.endpoint = null
    this.lastStep = -1
  }
  startJob(job: Job) {
    if (!this.unlocked(job)) return
    this.abandon()
    this.mission = new Mission(job)
    this.waypoint = null
    this.checkpoint = { ...this.pose }
    this.message(job.name)
    this.lastStep = -1
    this.stage()
  }
  retry() {
    if (!this.mission) return
    this.reset(this.checkpoint)
    this.mission.retry()
    this.target = null
    this.lastStep = -1
    this.stage()
  }
  private stage() {
    const m = this.mission
    if (!m || !m.step || this.lastStep === m.index) return
    const step = m.step
    this.lastStep = m.index
    this.target = null
    this.endpoint = step.target ?? (step.location ? this.goal(step.location) : null)
    if (step.type === 'checkpoint') {
      this.checkpoint = { ...this.pose }
      this.message('Checkpoint saved')
    }
    if (step.type === 'defend' && !step.location) this.endpoint = { ...this.pose }
    if (step.type === 'enterVehicle' && !this.driving) this.endpoint = this.car.pose
    if (step.type === 'lose' && this.heat.level) this.endpoint = at('shop')
    if (step.type === 'chase' || step.type === 'follow') {
      const dest = this.endpoint!
      const path = this.net.route(this.pose, dest)
      const i = Math.max(
        1,
        path.findIndex((q) => dist(q, this.pose) > 28),
      )
      const next = path[i] ?? dest
      this.target = shift(facing(this.pose, angle(this.pose, next)), Math.min(31, dist(this.pose, next)))
      this.trail = path.slice(i)
      this.endpoint = this.target
    }
    if (step.type === 'dialogue') this.events.emit('dialogue', step.text)
    if (step.type === 'race') this.events.emit('sound', 'collect')
  }
  private missions() {
    const m = this.mission
    if (!m) return
    this.stage()
    const current = m.step
    if (this.target) {
      this.target = move(this.target, this.trail, current.type === 'follow' ? 8 : 12, STEP)
      this.endpoint = this.target
    }
    m.tick(STEP, {
      p: this.pose,
      driving: this.driving,
      speed: this.car.speed,
      hp: this.car.hp,
      heat: this.heat.level,
      target: this.endpoint,
      targetDone: !this.trail.length,
    })
    if (current?.type === 'chase' && m.step !== current) this.heat.set(2, this.pose)
    if (m.failed) {
      this.failed = m.failed
      this.events.emit('sound', 'bad')
      return
    }
    if (!m.done) {
      this.stage()
      return
    }
    const s = this.progress,
      j = m.job
    if (!s.done.includes(j.id)) s.done.push(j.id)
    if (j.kind === 'taxi') s.stats.fares++
    if (j.kind === 'delivery') s.stats.deliveries++
    if (j.kind === 'race') s.stats.races++
    if (j.id === 'oval' && (!s.stats.bestLap || m.raceTime < s.stats.bestLap))
      s.stats.bestLap = m.raceTime
    const prize = Math.max(0, j.cash - (j.kind === 'delivery' ? Math.round(m.damage * 2) : 0))
    s.cash += prize
    this.message(j.name + '   /   +$' + prize)
    this.events.emit('sound', 'reward')
    this.abandon()
    this.events.emit('autosave', true)
  }
  private hurt(hp: number) {
    const s = this.progress
    const armor = Math.min(hp, s.armor)
    s.armor -= armor
    s.health = Math.max(0, s.health - (hp - armor))
    if (!this.driving) this.walker.play('hit', 0.25)
  }
  private consequence(arrest: boolean) {
    const s = this.progress,
      reason = arrest ? 'Booked at County' : 'Back on your feet'
    if (arrest) s.stats.arrests++
    const cost = Math.min(s.cash, arrest ? 250 : 125)
    s.health = 100
    s.armor = 0
    s.cash -= cost
    this.reset(facing(this.goal(arrest ? 'police' : 'hospital'), 0))
    this.banner = reason + '   /   −$' + cost
    this.bannerTime = 3
    if (this.mission) this.failed = this.mission.failed = reason
    this.events.emit('sound', 'bad')
  }
  private attack() {
    if (this.cooldown > 0) return
    const w = this.walker
    const pulse = this.aiming && this.mode !== modes[0] && this.ammo > 0
    this.cooldown = pulse ? (this.mode === 'Burst' ? 0.17 : 0.36) : 0.48
    if (pulse) this.ammo--
    w.play(pulse ? 'shoot' : 'punch', this.cooldown)
    this.events.emit('sound', 'swing')
    let best = pulse ? 26 : 2.25,
      victim
    for (const n of this.pop.people) {
      const r = dist(n.p, w.pose)
      if (
        r < best &&
        Math.abs(wrap(angle(w.pose, n.p) - w.pose.yaw)) <
          (pulse ? (this.input.connected ? 0.24 : 0.13) : 1.15) &&
        this.pop.visible(w.pose, n.p)
      ) {
        best = r
        victim = n
      }
    }
    if (victim) {
      this.events.emit('crime', 1)
      this.pop.scare(w.pose, 20)
      victim.state = ++this.attacks % 2 ? 'hit' : 'knockdown'
      victim.timer = victim.state === 'hit' ? 0.55 : 2.4
      this.events.emit('sound', 'hit')
    }
  }
  command(key: string) {
    switch (key) {
      case 'KeyF':
        this.toggle()
        break
      case 'Space':
        if (!this.driving && this.walker.grounded) {
          this.walker.jump = true
          this.events.emit('sound', 'jump')
        }
        break
      case 'KeyH':
        if (this.driving) {
          this.car.horn = 0.6
          this.events.emit('sound', 'horn')
          this.pop.scare(this.pose, 7)
        }
        break
      case 'KeyL':
        this.car.lights = !this.car.lights
        this.message('Lights ' + (this.car.lights ? 'on' : 'off'))
        break
      case 'KeyT':
        if (this.driving) this.progress.radio = (this.progress.radio + 1) % 6
        break
      case 'KeyR':
        this.recover()
        break
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
        this.mode = modes[Number(key.at(-1)) - 1]
        break
      case 'KeyE':
        return this.interact()
      case 'Enter':
        if (this.mission && ['cutsceneShot', 'dialogue'].includes(this.mission.step?.type))
          this.mission.elapsed = 1e6
        break
    }
  }
  recover() {
    const o = this.net.closest(this.pose)
    const heat = this.heat.level,
      hp = this.car.hp
    this.reset(o.d > 130 ? this.lastPosition : o.p)
    this.car.hp = Math.max(1, hp)
    this.heat.set(heat, this.pose)
    this.message('Back on the road')
  }
  private depth(p: Pose) {
    const {
      shoreline = [],
      reservoir: [x, z, rx, rz],
      water,
    } = this.map
    let deep = 0
    if (Math.abs(p.x - x) < rx + 80 && Math.abs(p.z - z) < rz + 80) {
      let inside = false
      for (let i = 0, j = shoreline.length - 1; i < shoreline.length; j = i++) {
        const a = shoreline[i],
          b = shoreline[j]
        if (a[1] > p.z !== b[1] > p.z && p.x < ((b[0] - a[0]) * (p.z - a[1])) / (b[1] - a[1]) + a[0])
          inside = !inside
      }
      if (inside) deep = 1
    }
    for (const w of water)
      for (let i = 1; i < w.points.length; i++) {
        const [a, b] = w.points[i - 1],
          [c, d] = w.points[i],
          r = w.width / 2
        if (
          p.x < Math.min(a, c) - r ||
          p.x > Math.max(a, c) + r ||
          p.z < Math.min(b, d) - r ||
          p.z > Math.max(b, d) + r
        )
          continue
        const dx = c - a,
          dz = d - b,
          t = Math.min(1, Math.max(0, ((p.x - a) * dx + (p.z - b) * dz) / (dx * dx + dz * dz || 1)))
        deep = Math.max(deep, Math.min(1, (r - Math.hypot(p.x - a - t * dx, p.z - b - t * dz)) / 4))
      }
    if (deep > 0) {
      const n = this.net.closest(p)
      if (n.d < n.edge.road.width * 0.5 + 2) return 0
    }
    return deep
  }
  private environment() {
    const c = this.car,
      p = this.pose,
      s = this.progress
    if (this.pop.tickNo % 8 === 0) {
      this.water = this.depth(p)
      if (
        !this.water &&
        !this.sinking &&
        this.driving &&
        this.nearTimer <= 0 &&
        Math.abs(p.x) < 15000 &&
        Math.abs(p.z) < 15100
      ) {
        this.nearTimer = 1.8
        this.lastPosition = { ...p }
      }
      if (this.water > 0.65 && this.driving && !this.sinking) {
        this.events.emit('sound', 'splash')
        this.sinking = STEP
      }
      if (this.driving && this.lastBump <= 0 && Math.abs(c.speed) > 4) {
        for (const q of this.map.potholes)
          if (Math.abs(q[0] - p.x) < 1.25 && Math.abs(q[1] - p.z) < 1.6) {
            this.lastBump = 0.45
            c.bounce = 0.18
            this.events.emit('sound', 'hit')
            break
          }
      }
    }
    if (this.sinking && (this.sinking += STEP) > 1.65) {
      this.reset(this.lastPosition)
      this.message('Towed out of the water')
      return
    }
    this.gold.forEach((q, i) => {
      if (!s.gold.includes(i) && dist(q, p) < 2.7) {
        s.cash += 125
        s.gold.push(i)
        this.events.emit('sound', 'collect')
        this.message('Golden barrel  ' + s.gold.length + ' / 50    +$125')
        this.events.emit('autosave', true)
      }
    })
    if (!this.driving) return
    if (this.launch >= 0) {
      if (c.elevation <= 0.001 && c.airSpeed <= 0) {
        if (!s.jumps.includes(this.launch)) {
          s.jumps.push(this.launch)
          s.cash += 400
          this.message('Stunt landed   +$400')
          this.events.emit('sound', 'reward')
          this.events.emit('autosave', true)
        }
        this.launch = -1
      }
    } else
      for (let i = 0; i < this.ramps.length; i++)
        if (dist(this.ramps[i], p) < 3 && Math.abs(c.speed) > 11) {
          this.launch = i
          c.jump(7.5)
          this.events.emit('sound', 'jump')
          break
        }
    if (c.impact > 3.4 && this.lastCrash <= 0 && !this.pop.empty) {
      this.lastCrash = 0.5
      const damage = Math.min(45, c.impact * 1.4)
      c.hp = Math.max(0, c.hp - damage)
      if (this.mission) this.mission.damage += damage
      s.stats.crashes++
      this.events.emit('impact', c.pose)
      this.events.emit('sound', 'hit')
      this.pop.scare(c.pose, 16)
      for (const v of this.pop.cars)
        if (!v.park && dist(v.p, p) < 6) {
          this.events.emit('crime', v.police ? 2 : 1)
          break
        }
      if (c.impact > 16) this.hurt(9)
    }
    if (c.hp <= 0) {
      this.wreck += STEP
      if (this.wreck > 1.2 && this.wreck < 1.2 + STEP) {
        this.events.emit('impact', c.pose)
        this.events.emit('sound', 'thunder')
      }
      if (this.wreck > 2.6) this.consequence(false)
    }
  }
  density(preset: string, settings: Settings) {
    const count = preset === 'Low' ? 14 : preset === 'Medium' ? 26 : preset === 'Ultra' ? 54 : 40
    this.pop.carLimit = Math.round(count * settings.traffic)
    this.pop.pedLimit = Math.round(count * 2 * settings.peds)
    this.pop.radius = preset === 'Low' ? 145 : preset === 'Ultra' ? 340 : 225
    this.reduce = settings.reduceMotion
  }
  tick(control: Drive, hour: number, weather: string) {
    const c = this.car,
      w = this.walker,
      s = this.progress,
      input = this.input
    if (this.failed) return
    s.stats.playSeconds += STEP
    this.nearTimer -= STEP
    this.lastCrash -= STEP
    this.lastBump -= STEP
    this.cooldown -= STEP
    if (this.bannerTime > 0 && (this.bannerTime -= STEP) <= 0) this.banner = ''
    this.pop.night = hour < 6 || hour > 21
    c.wet = ['rain', 'snow', 'thunderstorm'].includes(weather)
    if (this.mission?.step?.type === 'cutsceneShot') {
      this.missions()
      return
    }
    if (this.transition) this.advanceDoor()
    this.aiming = !this.driving && input.aiming
    if (!this.driving && !this.transition) {
      if (input.fire) this.attack()
      w.step(control, input.orbit, input.sprint, input.keys.has('ControlLeft'), this.aiming, this.water)
      this.footfall += w.speed * STEP
      if (w.grounded && this.footfall > 1.75) {
        this.footfall = 0
        this.events.emit('sound', 'step')
      }
      s.stats.foot += dist(w.pose, w.previous)
    }
    const event = this.pop.tick(c, this.pose, this.driving ? Math.abs(c.speed) < 1.2 : w.speed < 0.45)
    c.step(!this.driving || this.transition || this.sinking || this.wreck ? stopped : control)
    if (this.driving) s.stats.distance += dist(c.pose, c.previous)
    if (event === 'arrest' || s.health <= 0) {
      this.consequence(event === 'arrest')
      return
    }
    if (event === 'escape') {
      this.message('Clear of the patrols')
      s.stats.escapes++
    }
    this.environment()
    if (!this.wreck) this.missions()
    this.crowd.tick(STEP, hour, weather)
    this.universe.tick(STEP, hour, weather)
    if (this.waypoint && dist(this.pose, this.waypoint) < 12) {
      this.waypoint = null
      this.message('Waypoint reached')
    }
    if (
      ++this.boundary % 30 === 0 &&
      (this.pose.x < -15600 || this.pose.x > 19000 || this.pose.z < -17875 || this.pose.z > 15370)
    ) {
      this.reset(this.lastPosition)
      this.message('City limits')
    }
    if (!this.pop.empty && !this.mission && (this.lastSave += STEP) > 100) {
      this.lastSave = 0
      this.events.emit('autosave', true)
    }
  }
}
