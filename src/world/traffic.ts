import R from '@dimforge/rapier3d-compat'
import { Components, EventsBus } from '../core/events'
import { Heat } from '../gameplay/heat'
import { mixPose, wrap, type Pose } from '../gameplay/drive'
import { at } from '../gameplay/locations'
import { box, STEP, type Model, type Car } from '../physics/car'
import type { Manifest } from './assets'
import { Network, along, dist, rng, angle, shift, type Node, type Point, type Edge } from './graph'
import tuning from '../gameplay/vehicles.json'
type Driver = {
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
    this.people.add(v)
    return v
  }
  spawn(center: Pose, hero: Pose) {
    const near = this.net.near(center, this.radius)
    if (!near.length) return
    const { random } = this,
      desired = this.heat.level ? this.heat.level + 1 : 0
    let cops = 0,
      moving = 0,
      parked = 0
    for (const [id, v] of this.cars.rows) {
      if (
        dist(center, v.p) > this.radius * 1.42 ||
        v.stuck > 23 ||
        (v.police && cops >= desired) ||
        (!v.park && moving >= this.carLimit && !v.police) ||
        (v.park && parked >= this.carLimit * 0.6)
      ) {
        if (v.body) this.world.removeRigidBody(v.body)
        this.cars.remove(id)
        continue
      }
      if (v.police) cops++
      if (v.park) parked++
      else moving++
    }
    if (cops < desired) {
      const entry = this.net.closest(at('police')).p
      let p = entry
      if (dist(p, center) > 145) {
        const path = this.net.route(center, entry)
        p = this.net.closest(path.find((o) => dist(o, center) > 74) ?? shift(center, -75)).p
      }
      if (dist(p, center) > 20 && dist(p, center) < this.radius)
        this.driver(
          p,
          this.heat.level === 5 && cops % 2 ? 'suv' : 'ccpd',
          false,
          undefined,
          undefined,
          true,
        )
    }
    const maxPed = Math.round(
      this.pedLimit * (this.night ? 0.54 : 1) * (Math.hypot(center.x, center.z) > 2250 ? 0.6 : 1),
    )
    for (const [id, v] of this.people.rows)
      if (dist(v.p, center) > 157 || this.people.rows.size > maxPed) this.people.remove(id)
    const local = near.filter(
      (e) => e.length > 6 && dist(e.a, center) < 112 && !e.road.class?.includes('motorway'),
    )
    for (let i = 0; i < 145 && local.length && this.people.rows.size < maxPed; i++) {
      const e = this.pick(local),
        s = random() * e.length,
        side = random() > 0.5 ? 1 : -1,
        p = along(e, s, 0, side)
      if (dist(p, center) < (this.tickNo < 3 ? 7 : 28)) continue
      this.person(p, e, s, side)
    }
    for (let i = 0; i < 230; i++) {
      const park = moving >= this.carLimit || random() < 0.36
      if (park && parked >= this.carLimit * 0.6) {
        if (moving >= this.carLimit) break
        continue
      }
      const e = this.pick(near)
      if (e.length < 7 || (park && (e.road.width < 9 || e.road.class?.includes('motorway')))) continue
      const s = 3 + random() * (e.length - 6)
      const kind = park ? this.pick(roster.slice(0, 6)) : this.pick(roster)
      const p = park
        ? shift(along(e, s, 0), 0, e.road.width * 0.5 - (e.one ? 0 : 1.75) - 1.15)
        : along(e, s, 0)
      const d = dist(p, center)
      if (
        d > this.radius ||
        d < (this.tickNo < 3 ? (park ? 9 : 19) : 65) ||
        dist(p, hero) < 8 ||
        (Math.abs(p.x) < 5 && p.z > 55 && p.z < 132)
      )
        continue
      let occupied = false
      for (const v of this.cars)
        if (dist(v.p, p) < 8) {
          occupied = true
          break
        }
      if (occupied) continue
      this.driver(p, kind, park, e, s)
      if (park) parked++
      else moving++
    }
  }
  physics(v: Driver, d: number) {
    if (this.empty) return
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
    const { edge: e, p } = v
    const end = e.length - v.s
    if (this.tickNo % 5 === 0) {
      const flow = (lane: number) => {
        let gap = 100,
          lead = 0,
          behind = 100
        for (const o of this.cars) {
          if (o === v || o.edge !== e || o.lane !== lane || o.park) continue
          const diff = o.s - v.s
          if (diff >= 0 && diff < gap) {
            gap = diff
            lead = o.speed
          }
          if (diff < 0) behind = Math.min(behind, -diff - o.speed)
        }
        return { acc: idm(v.speed, e.limit, gap - 4.6, lead), behind }
      }
      const same = flow(v.lane)
      v.choice = same.acc
      if (e.lanes > 1 && end > 16 && same.acc < 0 && v.idle <= 0) {
        const other = (v.lane + 1) % e.lanes,
          alt = flow(other)
        if (alt.behind > 7 && alt.acc > same.acc + 0.5) {
          v.lane = other
          v.choice = alt.acc
          v.idle = 3
        }
      }
      const stopped = e.b.stop || (v.kind === 'bus' && e.b.bus)
      const red = e.b.signal && !green(this.time, e.yaw, e.b)
      const occupied = this.reservations.get(e.b) ?? 0
      if (
        end < 28 &&
        end > 1 &&
        v.stuck < 14 &&
        (red || (stopped && v.wait < (e.b.bus ? 3 : 1)) || (occupied > this.time && v.wait < 2))
      ) {
        v.choice = Math.min(v.choice, idm(v.speed, e.limit, end - 2, 0))
      }
      if (dist(p, hero.pose) < 19) {
        const front = shift(p, Math.max(3, v.speed * 0.7))
        if (dist(front, hero.pose) < 5 || dist(shift(p, 3), hero.pose) < 3) v.choice = -7.6
        if (hero.horn > 0 || hero.impact > 2 || this.siren > 0.6) v.panic = 2.4
      }
    }
    if (v.speed < 0.45) {
      v.stuck += STEP
      if (end < 8) v.wait += STEP
    } else v.stuck = 0
    v.idle -= STEP
    v.panic -= STEP
    v.speed = Math.max(0, v.speed + STEP * (v.panic > 0 ? -3 : v.choice))
    v.s += v.speed * STEP
    if (v.s >= e.length) {
      this.reservations.set(e.b, this.time + 1.05)
      const options = e.b.out.filter((o) => o.b !== e.a)
      const straight = options.filter((o) => Math.abs(wrap(o.yaw - e.yaw)) < 0.5)
      const next = this.pick(
        straight.length && this.random() < 0.8 ? straight : options.length ? options : e.b.out,
      )
      if (next) {
        v.edge = next
        v.lane = Math.min(v.lane, next.lanes - 1)
        v.s -= e.length
        v.wait = 0
      } else {
        v.speed = 0
        v.stuck = 24
      }
    }
    v.p = mixPose(p, along(v.edge, v.s, v.lane), 0.18)
    if (v.police && this.heat.level >= 2) {
      const goal = this.heat.searching ? this.heat.last : center
      v.repath -= STEP
      if (v.repath < 0) {
        v.trail = this.net.route(p, goal).slice(1)
        v.repath = 1.2 + this.random() * 0.8
      }
      const d = dist(p, goal)
      if (d < 29 && this.visible(p, goal)) v.trail = [goal]
      v.p = move(p, v.trail, Math.min(14 + 2 * this.heat.level, d * 0.88), STEP)
      v.stuck = 0
    }
  }
  visible(a: Point, b: Point) {
    const d = dist(a, b)
    if (d < 1) return true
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
      const d = dist(n.p, car.pose)
      if (
        d < 2.1 &&
        Math.abs(car.speed) > 5 &&
        n.state !== 'knockdown' &&
        !this.empty &&
        car.elevation < 1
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
        } else {
          n.state = this.random() < 0.68 ? 'walk' : this.pick(['talk', 'phone', 'idle', 'wave'])
          n.timer = 2 + this.random() * 6
        }
      }
      if (n.state !== 'walk' && n.state !== 'flee') continue
      const e = n.edge,
        run = n.state === 'flee'
      if (n.cross > 0) {
        n.cross = Math.max(0, n.cross - (dt * 1.7) / e.road.width)
      } else if (n.s < e.length) n.s += (run ? 4.8 : n.speed) * dt
      else {
        if (!run && e.b.signal && !green(this.time, e.yaw, e.b)) continue
        const choices = e.b.out.filter((o) => o.b !== e.a)
        const next = this.pick(choices.length ? choices : e.b.out)
        if (!next) {
          n.timer = 1
          n.state = 'idle'
          continue
        }
        if (next.b === e.a) n.side *= -1
        if (!run && e.b.out.length >= 3 && this.random() < 0.13) {
          n.side *= -1
          n.cross = 1
        }
        n.edge = next
        n.s = 0
      }
      const target = along(n.edge, n.s, 0, n.side * (1 - 2 * n.cross || 0.01))
      const length = dist(n.p, target)
      if (length > 0.003) {
        target.yaw = angle(n.p, target)
        const next = mixPose(n.p, target, Math.min(1, ((run ? 5 : 1.9) * dt) / length))
        next.yaw = n.p.yaw + wrap(target.yaw - n.p.yaw) * 0.24
        if (
          !this.empty &&
          dist(n.p, center) < 40 &&
          !this.visible(n.p, shift({ ...next, yaw: target.yaw }, 0.32))
        ) {
          n.s += 1.7
          n.state = 'idle'
          n.timer = 2
        } else n.p = next
      }
    }
  }
  tick(car: Car, p: Pose, stopped: boolean) {
    this.time += STEP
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
      if (this.blocked && dist(this.blocked, p) < 4) {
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
