import R from '@dimforge/rapier3d-compat'
import { Components, EventsBus } from '../core/events'
import { Heat } from '../gameplay/heat'
import { wrap, type Pose } from '../gameplay/drive'
import { clearGround, vehicleCovers, type StreetSpace } from '../crowd/clearance'
import { fillSidewalks } from '../crowd/footfall'
import { drive } from '../crowd/motorists'
import { walk } from '../crowd/walking'
import { views } from '../debug/bookmarks'
import { at } from '../gameplay/locations'
import { box, STEP, type Model, type Car } from '../physics/car'
import type { Manifest } from './assets'
import { Network, along, dist, rng, angle, shift, type Node, type Point, type Edge } from './graph'
import tuning from '../gameplay/vehicles.json'
export type Driver = {
  p: Pose
  prev: Pose
  edge: Edge
  s: number
  lane: number
  speed: number
  body: R.RigidBody | null
  kind: Model
  wait: number
  stuck: number
  park: boolean
  police: boolean
  choice: number
  idle: number
  panic: number
  trail: Point[]
  repath: number
}
type Ped = {
  p: Pose
  prev: Pose
  edge: Edge
  s: number
  side: number
  skin: string
  state: string
  timer: number
  speed: number
  cross: number
  offset: number
  circuit?: Point[]
  stopAt?: number
  slot?: number
  pace?: number
}
const roster: Model[] = [
  'sedan',
  'suv',
  'taxi',
  'coupe',
  'sedan',
  'pickup',
  'truck',
  'suv',
  'bus',
  'taxi',
]
export function idm(v: number, desired: number, gap: number, lead: number) {
  const space = 2 + Math.max(0, v * 1.18 + (v * (v - lead)) / 5.8)
  return Math.max(
    -7.6,
    2.4 * (1 - (v / Math.max(0.1, desired)) ** 4 - (space / Math.max(0.25, gap)) ** 2),
  )
}
export function green(t: number, yaw: number, node: Node) {
  const phase = (t + Math.round((node.x + node.z) * 0.01) * 2 + 4800) % 24
  return Math.abs(Math.cos(yaw)) > 0.7 ? phase < 10.8 : phase >= 12 && phase < 22.8
}
export function move(p: Pose, path: Point[], speed: number, dt: number): Pose {
  let next = path[0]
  while (next && dist(p, next) < 1.6) {
    path.shift()
    next = path[0]
  }
  if (!next) return p
  return shift({ ...p, yaw: p.yaw + wrap(angle(p, next) - p.yaw) * Math.min(1, dt * 9) }, speed * dt)
}
export class Population {
  cars = new Components<Driver>()
  people = new Components<Ped>()
  random = rng(317)
  reservations = new Map<Node, number>()
  time = 0
  tickNo = 0
  blocked: Pose | null = null
  blockadeTimer = 0
  heli: Pose | null = null
  civilianDelay = 0
  siren = 0
  carLimit = 40
  pedLimit = 80
  radius = 235
  night = false
  empty = false
  space?: StreetSpace
  heading?: () => number
  shops?: () => readonly (Point & { yaw?: number })[]
  private heroModel: Model = 'coupe'
  private get capacity() {
    return Math.min(this.radius <= 145 ? 28 : 80, this.pedLimit)
  }
  constructor(
    readonly net: Network,
    readonly world: R.World,
    readonly manifest: Manifest,
    readonly heat: Heat,
    readonly events: EventsBus,
  ) {}
  pick<T>(list: T[]) {
    return list[Math.floor(this.random() * list.length)]
  }
  clear() {
    for (const v of this.cars) if (v.body) this.world.removeRigidBody(v.body)
    this.cars.rows.clear()
    this.people.rows.clear()
    this.reservations.clear()
    this.blocked = this.heli = null
    this.blockadeTimer = 0
    this.civilianDelay = this.siren = 0
    this.tickNo = 0
  }
  driver(p: Pose, kind: Model, park: boolean, edge?: Edge, s?: number, police = false) {
    if (!edge || s === undefined) {
      const r = this.net.closest(p)
      edge = r.edge
      s = r.s
    }
    const v: Driver = {
      p,
      prev: p,
      edge,
      s,
      lane: 0,
      speed: park ? 0 : edge.limit * 0.65,
      kind,
      body: null,
      wait: 0,
      stuck: 0,
      park,
      police,
      choice: 0,
      idle: 0,
      panic: 0,
      trail: [],
      repath: 0,
    }
    this.cars.add(v)
    return v
  }
  remove(v: Driver) {
    if (v.body) this.world.removeRigidBody(v.body)
    for (const [id, value] of this.cars.rows) if (value === v) this.cars.remove(id)
  }
  person(p: Pose, e?: Edge, s = 0, side = 1) {
    const edge = e ?? this.net.closest(p).edge
    const v: Ped = {
      p,
      prev: p,
      edge,
      s,
      side,
      state: 'walk',
      skin: 'npc' + (1 + Math.floor(this.random() * 6)),
      timer: 3 + this.random() * 9,
      speed: 1.1 + this.random() * 0.65,
      cross: 0,
      offset: this.random(),
    }
    // A driver stepping out after a car swap can arrive between spawn ticks.
    if (this.capacity > 0 && this.people.rows.size >= this.capacity) {
      let farthest = -1,
        remove = 0
      for (const [id, other] of this.people.rows) {
        const d = dist(other.p, p)
        if (d > farthest) {
          farthest = d
          remove = id
        }
      }
      this.people.remove(remove)
    }
    if (this.capacity > 0) this.people.add(v)
    return v
  }
  canStand(p: Pose, hero: Pose) {
    if (vehicleCovers(p, hero, this.heroModel, this.manifest, 1.1)) return false
    for (const v of this.cars) if (vehicleCovers(p, v.p, v.kind, this.manifest, 0.8)) return false
    return clearGround(this.world, this.space, p)
  }
  // Pedestrian desire lines between the four Meridian shop doors and Court Street.
  private promenade(limit: number, hero: Pose, center: Pose) {
    const rows: [number, number, number, string][] = [
      [5.55, 121, 1, 'walk'],
      [6.58, 121.7, 2, 'walk'],
      [7.42, 116, -3, 'walk'],
      [-11.3, 117, -5, 'walk'],
      [-12.6, 119, -1, 'walk'],
      [-10.85, 110, 4, 'walk'],
      [4.95, 111, 6, 'walk'],
      [7.92, 123.45, 5, 'phone'],
      [-14, 120, 3, 'wave'],
      [6.6, 98, -1, 'walk'],
      [7.75, 95, 4, 'talk'],
      [7.92, 93.7, -6, 'talk'],
      [-10, 94, 3, 'walk'],
      [-11, 87, -6, 'walk'],
      [-12.4, 87, -4, 'walk'],
      [-12.65, 132, 6, 'walk'],
      [6.85, 134, -5, 'walk'],
      [6.35, 82, 2, 'walk'],
      [-9, 104, 4, 'walk'],
      [-9.5, 105, 6, 'walk'],
      [5.6, 76, 1, 'walk'],
    ]
    const existing = new Set(Array.from(this.people, (n) => n.slot))
    const retire = [...this.people.rows]
      .filter(([, n]) => !n.circuit && dist(n.p, center) > 55)
      .sort((a, b) => dist(a[1].p, center) - dist(b[1].p, center))
    for (const [slot, [x, z, variant, state]] of rows.entries()) {
      if (slot >= limit || existing.has(slot)) continue
      const right = x > 0,
        sign = variant > 0 ? 1 : -1
      const points =
        z === 104 || z === 105
          ? [
              { x: 6, z: z + 0.4 },
              { x: 7, z: 123 },
              { x: 6, z: z + 0.4 },
              { x: -11.6, z: z - 0.15 },
              { x: -11.55, z: 136 },
              { x: -11.6, z: z - 0.15 },
            ]
          : [
              { x: x + 1.4, z: 75 + (Math.abs(x) % 3) },
              { x: x + (right ? 1.2 : -0.7), z: 76 },
              { x: x + (right ? 0.55 : -0.4), z: 139 },
              { x: x - 0.44, z: 139 },
            ]
      if (sign < 0) points.reverse()
      const pos = { x, z, yaw: angle({ x, z }, points[0]) }
      if ((this.tickNo && dist(pos, center) < 24) || !this.canStand(pos, hero)) continue
      if ([...this.people].some((n) => dist(pos, n.p) < 0.9)) continue
      if (this.people.rows.size >= limit) {
        const old = retire.pop()
        if (!old) return
        this.people.remove(old[0])
      }
      const ped = this.person(pos)
      ped.slot = slot
      ped.circuit = points
      ped.skin = 'npc' + Math.abs(variant)
      ped.state = state
      ped.speed = variant === 1 || variant === 2 ? 1.28 : 1.2 + this.random() * 0.55
      ped.timer = state === 'walk' ? 12 : 6
    }
  }
  private available(p: Pose, hero: Pose, gap: number) {
    if (dist(p, hero) < 10 || this.space?.blocked(p)) return false
    if (Math.abs(p.x) < 6 && p.z > 52 && p.z < 135) return false
    for (const v of this.cars) if (dist(v.p, p) < gap) return false
    for (const n of this.people) if (dist(n.p, p) < 5.8) return false
    return this.visible(shift(p, -2.6), shift(p, 2.6))
  }
  private dispatch(center: Pose, hero: Pose, near: Edge[], cops: number) {
    const station = at('police')
    // Pick an inbound approach from the station side. Do not stack successive
    // units on the same graph vertex or materialize them at the player's feet.
    let best = Infinity,
      unit: { edge: Edge; s: number; p: Pose } | undefined
    const bearing = angle(center, station)
    for (const edge of near) {
      if (edge.length < 10 || edge.road.width < 7 || !edge.b.out.length || edge.road.class === 'raceway')
        continue
      const s = edge.length * 0.5
      const p = along(edge, s, 0)
      const d = dist(center, p)
      if (d < 54 || d > Math.min(145, this.radius)) continue
      const approach = Math.cos(p.yaw - angle(p, center))
      const score =
        Math.abs(d - 88) -
        36 * approach -
        18 * Math.cos(bearing - angle(center, p)) +
        Math.min(50, dist(p, station)) +
        this.random() * 12
      if (score < best && this.available(p, hero, 16)) {
        best = score
        unit = { edge, s, p }
      }
    }
    if (!unit) return
    const { p, edge, s } = unit
    this.driver(p, this.heat.level === 5 && cops % 2 ? 'suv' : 'ccpd', false, edge, s, true)
  }
  private traffic(center: Pose, hero: Pose, near: Edge[]) {
    const desired = this.heat.level ? this.heat.level + 1 : 0
    const movingLimit = Math.max(0, Math.min(this.carLimit, this.radius <= 145 ? 14 : 40) - desired)
    const parkLimit = Math.round(movingLimit * 0.25)
    let cops = 0,
      moving = 0,
      parked = 0
    for (const [id, v] of this.cars.rows) {
      const surplus = v.police ? cops >= desired : v.park ? parked >= parkLimit : moving >= movingLimit
      if (dist(center, v.p) > this.radius * 1.32 || v.stuck > 23 || surplus) {
        if (v.body) this.world.removeRigidBody(v.body)
        this.cars.remove(id)
      } else if (v.police) cops++
      else if (v.park) parked++
      else moving++
    }
    for (const [node, until] of this.reservations) if (until <= this.time) this.reservations.delete(node)
    if (cops < desired) this.dispatch(center, hero, near, cops)
    if (!near.length || (moving >= movingLimit && parked >= parkLimit)) return
    const roads = near.filter(
      (e) =>
        e.length > 11 &&
        e.road.width >= 7 &&
        e.b.out.length &&
        e.road.class !== 'raceway' &&
        e.road.class !== 'busway' &&
        e.road.class !== 'service' &&
        dist(e.a, center) < this.radius + e.length,
    )
    if (!roads.length) return
    for (let i = 0; i < 200 && (moving < movingLimit || parked < parkLimit); i++) {
      const park = moving >= movingLimit || (parked < parkLimit && this.random() < 0.24)
      const e = this.pick(roads)
      const pad = park ? 12 : 5
      if (e.length <= 2 * pad) continue
      const s = pad + this.random() * (e.length - 2 * pad)
      const p = along(e, s, 0)
      if (park) {
        // Measure from the outermost travel lane, including on one-way roads.
        const curb = e.road.width / 2 - 1.16
        const outer = e.one ? (e.lanes - 1) * 1.55 : 1.75 + (e.lanes - 1) * 3.05
        if (curb - outer < 2.65 || e.road.class.startsWith('motorway') || e.road.class.endsWith('_link'))
          continue
        const place = shift(along(e, s, e.lanes - 1), 0, curb - outer)
        p.x = place.x
        p.z = place.z
      }
      const d = dist(p, center)
      if (d > this.radius || d < (this.tickNo === 0 ? (park ? 12 : 22) : 62)) continue
      const kind =
        park || e.length < 28 || e.road.width < 10
          ? roster[Math.floor(this.random() * 6)]
          : this.pick(roster)
      if (!this.available(p, hero, park ? 8 : 12)) continue
      this.driver(p, kind, park, e, s)
      if (park) parked++
      else moving++
    }
  }
  spawn(center: Pose, hero: Pose) {
    const near = this.net.near(center, this.radius)
    this.traffic(center, hero, near)
    const view = { ...center, yaw: this.heading?.() ?? center.yaw }
    const title = views.title
    if (this.empty && dist(center, title.pose) < 0.1)
      view.yaw = Math.atan2(title.eye[0] - title.target[0], title.eye[2] - title.target[2])
    const shops = this.shops?.() ?? []
    const busy = Math.hypot(center.x, center.z) < 2200 || shops.some((s) => dist(s, center) < 145)
    const maxPed = Math.round(this.capacity * (this.night ? 0.74 : 1) * (busy ? 1 : 0.78))
    const sin = Math.sin(view.yaw),
      cos = Math.cos(view.yaw)
    for (const [id, n] of this.people.rows) {
      const d = dist(view, n.p)
      const behind = (n.p.x - view.x) * sin + (n.p.z - view.z) * cos > d * 0.2
      if (d > 135 || (d > 76 && behind && !n.circuit)) this.people.remove(id)
    }
    if (this.people.rows.size > maxPed) {
      const sorted = [...this.people.rows].sort((a, b) => dist(view, a[1].p) - dist(view, b[1].p))
      for (const [id] of sorted.slice(maxPed)) this.people.remove(id)
    }
    if (!near.length) return
    if (dist(center, { x: -1, z: 115 }) < 88 && this.tickNo % 120 === 0)
      this.promenade(maxPed, hero, center)
    fillSidewalks(this, view, hero, near, maxPed)
  }
  physics(v: Driver, d: number) {
    if (this.empty) {
      if (v.body) this.world.removeRigidBody(v.body)
      v.body = null
      return
    }
    if (v.body && d > 55) {
      this.world.removeRigidBody(v.body)
      v.body = null
    }
    if (!v.body && d < 43) {
      const fixed = R.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(v.p.x, 0.01, v.p.z)
        .setRotation({ x: 0, y: Math.sin(v.p.yaw / 2), z: 0, w: Math.cos(v.p.yaw / 2) })
      v.body = this.world.createRigidBody(fixed)
      this.world.createCollider(
        box(this.manifest[v.kind].colliders[0]).setMass(tuning[v.kind].mass).setFriction(0.18),
        v.body,
      )
    }
    const b = v.body
    if (!b) return
    if (b.isDynamic()) {
      const { x, z } = b.translation(),
        q = b.rotation()
      v.p = { x, z, yaw: 2 * Math.atan2(q.y, q.w) }
      return
    }
    if (v.park && d < 5) {
      b.setBodyType(R.RigidBodyType.Dynamic, true)
      b.setEnabledRotations(false, true, false, true)
      b.setLinearDamping(1.6)
      return
    }
    b.setNextKinematicTranslation({ x: v.p.x, y: 0.01, z: v.p.z })
    b.setNextKinematicRotation({ x: 0, y: Math.sin(v.p.yaw / 2), z: 0, w: Math.cos(v.p.yaw / 2) })
  }
  drive(v: Driver, hero: Car, center: Pose) {
    drive(this, v, hero, center)
  }
  visible(a: Point, b: Point) {
    const d = dist(a, b)
    if (d < 1e-6) return true
    // The opening shot can run with an unstepped Rapier broad phase.
    // Check the already-loaded footprint index while picking sightlines.
    if (this.space && (!this.tickNo || this.empty) && d > 1) {
      const dx = (b.x - a.x) / d,
        dz = (b.z - a.z) / d
      for (let s = 1; s < d; s += 1.5) {
        if (this.space.blocked({ x: a.x + dx * s, z: a.z + dz * s })) return false
      }
    }
    const ray = new R.Ray({ x: a.x, y: 1.45, z: a.z }, { x: (b.x - a.x) / d, y: 0, z: (b.z - a.z) / d })
    return !this.world.castRay(ray, d, true, R.QueryFilterFlags.ONLY_FIXED)
  }
  scare(p: Point, r: number) {
    for (const n of this.people)
      if (dist(n.p, p) < r && n.state !== 'knockdown') {
        n.timer = 3 + this.random() * 3
        n.state = this.random() < 0.16 ? 'cower' : 'flee'
      }
  }
  pedestrians(car: Car, center: Pose, dt: number) {
    this.civilianDelay -= dt
    for (const n of this.people) {
      n.prev = n.p
      n.timer -= dt
      if (
        Math.abs(car.speed) > 5 &&
        n.state !== 'knockdown' &&
        !this.empty &&
        car.elevation < 1 &&
        vehicleCovers(n.p, car.pose, car.model, this.manifest, 0.05)
      ) {
        n.state = 'knockdown'
        n.timer = 3
        if (this.civilianDelay < 0) {
          this.events.emit('crime', 1)
          this.events.emit('sound', 'hit')
          this.civilianDelay = 2
        }
      }
      if (n.timer <= 0) {
        if (n.state === 'knockdown') {
          n.state = 'get_up'
          n.timer = 0.8
        } else if (n.state === 'walk' && !n.cross && this.random() < 0.22) {
          n.state = this.pick(['phone', 'idle', 'wave'])
          n.timer = 1.6 + this.random() * 2.6
        } else {
          n.state = 'walk'
          n.timer = 6 + this.random() * 10
        }
      }
      if (n.state === 'walk' || n.state === 'flee') walk(this, n, car, center, dt)
    }
  }
  tick(car: Car, p: Pose, stopped: boolean) {
    this.time += STEP
    this.heroModel = car.model
    if (this.tickNo % 24 === 0) this.spawn(p, car.pose)
    if (this.tickNo % 2 === 0) this.pedestrians(car, p, STEP * 2)
    const heat = this.heat
    this.siren = 0
    let seen = false,
      close = false
    for (const v of this.cars) {
      v.prev = v.p
      if (!v.park) this.drive(v, car, p)
      this.physics(v, dist(v.p, car.pose))
      if (v.police) {
        const d = dist(v.p, p)
        this.siren = Math.max(this.siren, 1 - d / 108)
        if (d < 62 && this.visible(v.p, p)) {
          seen = true
          if (d < 5) close = true
        }
      }
    }
    if (heat.level >= 4) {
      const a = this.time * 0.39
      this.heli = { x: p.x + 30 * Math.sin(a), z: p.z + 30 * Math.cos(a), yaw: a }
      if (Math.sin(a) > 0.5) seen = true
    } else this.heli = null
    if (heat.level >= 3) {
      this.blockadeTimer -= STEP
      if (this.blockadeTimer <= 0) {
        this.blockadeTimer = 20
        this.blocked = this.net.closest(shift(p, 112)).p
      }
      if (!this.empty && this.blocked && dist(this.blocked, p) < 4) {
        car.hp = Math.max(0, car.hp - 18)
        car.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        this.events.emit('message', 'Roadblock  /  Tires damaged')
        this.events.emit('impact', car.pose)
        this.blocked = null
      }
    } else this.blocked = null
    this.tickNo++
    return heat.tick(STEP, p, seen, close && stopped)
  }
}
