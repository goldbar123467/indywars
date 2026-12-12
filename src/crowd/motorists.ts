import { wrap, type Pose } from '../gameplay/drive'
import { STEP, type Car, type Model } from '../physics/car'
import { along, angle, dist, shift, type Edge } from '../world/graph'
import { green, idm, type Driver, type Population } from '../world/traffic'

const turns = new WeakMap<Driver, Edge>()
const committed = new WeakMap<Driver, Edge>()
const passes = new WeakMap<Driver, Pose[]>()

function plan(pop: Population, edge: Edge) {
  const options = edge.b.out.filter((o) => o.b !== edge.a && o.road.class !== 'raceway')
  const straight = options.filter((o) => Math.abs(wrap(o.yaw - edge.yaw)) < 0.55)
  if (straight.length && pop.random() < 0.82) return pop.pick(straight)
  return pop.pick(options.length ? options : edge.b.out)
}

function bounds(pop: Population, kind: Model) {
  return pop.manifest[kind].colliders[0].max
}

// Project actual footprints onto the lane. An OSM way boundary, a recent
// lane change or a parked car should never make a lead vehicle disappear.
function flow(
  pop: Population,
  v: Driver,
  hero: Car,
  center: Pose,
  p: Pose,
  limit: number,
  chasing: boolean,
) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  const [width, , nose] = bounds(pop, v.kind)
  let gap = 150,
    lead = limit,
    safe = true,
    siren = false,
    vehicleAhead = false
  const vehicle = (q: Pose, kind: Model, speed: number, police: boolean) => {
    const dx = q.x - p.x,
      dz = q.z - p.z
    if (Math.abs(dx) > 85 || Math.abs(dz) > 85) return
    const ahead = -dx * sin - dz * cos
    const side = Math.abs(dx * cos - dz * sin)
    if (police && ahead < 0 && ahead > -28 && side < 5) siren = true
    if (side > 7 || ahead < -34 || ahead > gap + nose + 6) return
    const [w, , length] = bounds(pop, kind)
    const facing = Math.cos(q.yaw - p.yaw)
    const across = Math.abs(Math.sin(q.yaw - p.yaw))
    if (side > width + w * Math.abs(facing) + length * across + 0.12) return
    const extent = nose + length * Math.abs(facing) + w * across
    if (ahead < 0) {
      if (-ahead < extent + 2 + Math.max(0, speed * facing - v.speed * 0.4)) safe = false
      return
    }
    if (ahead - extent < gap) {
      gap = ahead - extent
      lead = Math.max(0, facing * speed)
      vehicleAhead = true
    }
  }
  for (const other of pop.cars) {
    if (other !== v) vehicle(other.p, other.kind, other.speed, other.police)
  }
  // A stationary title car still occupies its lane even with physics disabled.
  const onFoot = dist(hero.pose, center) > 0.4
  if ((!chasing || onFoot) && hero.elevation < 1) vehicle(hero.pose, hero.model, hero.speed, false)
  const yieldTo = (q: Pose, speed: number) => {
    const dx = q.x - p.x,
      dz = q.z - p.z
    const ahead = -dx * sin - dz * cos
    if (ahead < 0 || ahead > gap + nose + 1) return
    const side = dx * cos - dz * sin
    // Anticipate a walker entering the lane, but release the brake as soon
    // as the walker has cleared our side of the crossing.
    const lateral = speed * Math.sin(p.yaw - q.yaw)
    const predicted = side + lateral * Math.min(1.6, ahead / Math.max(2, v.speed))
    const margin = width + 0.54
    if (Math.abs(side) > margin && Math.abs(predicted) > margin && predicted * side > 0) return
    gap = Math.min(gap, ahead - nose - 0.35)
    lead = 0
    vehicleAhead = false
  }
  if (onFoot && !chasing) yieldTo(center, 0)
  for (const n of pop.people) {
    if (Math.abs(n.p.x - p.x) > 50 || Math.abs(n.p.z - p.z) > 50) continue
    yieldTo(n.p, n.state === 'walk' ? n.speed : n.state === 'flee' ? 4.8 : 0)
  }
  return { acc: idm(v.speed, limit, gap, lead), safe, gap, siren, vehicleAhead }
}

function accelerate(v: Driver) {
  v.speed = Math.max(0, v.speed + STEP * v.choice)
  v.stuck = v.speed < 0.35 ? v.stuck + STEP : 0
}

// A stalled patrol can go around a queue only on a road wide enough for
// another car, with clear pavement alongside it and space to merge back.
function pass(pop: Population, v: Driver, hero: Car, center: Pose) {
  for (const side of [-3.25, 3.25]) {
    const flank = shift(v.p, 0, side)
    const ahead = shift(flank, 15)
    const road = pop.net.closest(flank)
    if (road.d > road.edge.road.width / 2 - 1.25) continue
    const end = pop.net.closest(ahead)
    if (end.d > end.edge.road.width / 2 - 1.25) continue
    const lane = flow(pop, v, hero, center, flank, 10, true)
    if (lane.safe && lane.gap > 20 && pop.visible(v.p, flank) && pop.visible(flank, ahead)) {
      passes.set(v, [shift(flank, 4.5), ahead])
      v.repath = 0
      return
    }
  }
}

// Pursuit has a single source of motion. Updating both an unrelated civilian
// lane coordinate and the chase path used to snap patrol cars back on release.
function pursue(pop: Population, v: Driver, hero: Car, center: Pose) {
  const p = v.p
  const goal = pop.heat.searching ? pop.heat.last : center
  const d = dist(p, goal)
  const bypass = passes.get(v)
  if (bypass?.length && dist(p, bypass[0]) < 1.25) bypass.shift()
  if (bypass && (!bypass.length || d < 9 || v.stuck > 5)) passes.delete(v)
  const detour = passes.get(v)?.[0]
  const direct = !detour && d < 30 && pop.visible(p, goal)
  v.repath -= STEP
  if (direct || detour) {
    v.repath = 0
    v.trail.length = 0
  } else if (v.repath <= 0) {
    v.trail = pop.net.route(p, goal).slice(1)
    v.repath = 0.85 + pop.random() * 0.55
  }
  while (v.trail.length && dist(p, v.trail[0]) < 1.6 + 0.15 * v.speed) v.trail.shift()
  const next = detour ?? (direct ? goal : v.trail[0])
  const error = next ? wrap(angle(p, next) - p.yaw) : 0
  const radius = dist(hero.pose, center) > 0.4 ? 3.4 : 4.8
  const limit = detour ? 6 : 14 + 2.4 * pop.heat.level
  if (pop.tickNo % 5 === 0) {
    // Brake before corners and keep clear of the stopped player. Reaching a
    // last-known point without sight does not grant a live target.
    const turn = Math.max(0.08, Math.cos(error))
    let target = Math.min(limit * turn, Math.sqrt(14 * Math.max(0, d - radius)))
    const exit = v.trail[1]
    if (exit && Math.abs(wrap(angle(next, exit) - p.yaw)) > 0.65) {
      target = Math.min(target, Math.sqrt(30 + 9 * Math.max(0, dist(p, next) - 4)))
    }
    const clear = next && pop.visible(p, shift(p, 3 + v.speed * 0.2))
    const traffic = flow(pop, v, hero, center, p, limit, true)
    if (
      clear &&
      !detour &&
      d > 16 &&
      v.stuck > 0.45 &&
      traffic.vehicleAhead &&
      traffic.gap < 3 &&
      pop.tickNo % 30 === 0
    ) {
      pass(pop, v, hero, center)
    }
    v.choice = clear ? Math.max(-10, Math.min(5.6, (target - v.speed) * 4, traffic.acc * 2.4)) : -12
  }
  accelerate(v)
  if (!next || (direct && d <= radius)) {
    v.speed = 0
    return
  }
  const steering = STEP * (2.45 - Math.min(1.45, v.speed * 0.08))
  const yaw = p.yaw + Math.max(-steering, Math.min(steering, error))
  const step = Math.min(v.speed * STEP, direct ? d - radius : Infinity)
  v.p = shift({ ...p, yaw }, step)
}

export function drive(pop: Population, v: Driver, hero: Car, center: Pose): void {
  if (v.police && pop.heat.level >= 2) {
    pursue(pop, v, hero, center)
    return
  }
  const { edge: e, p } = v
  const end = e.length - v.s
  let next = turns.get(v)
  if (!next) {
    next = plan(pop, e)
    if (next) turns.set(v, next)
  }
  const signal = e.b.signal && !green(pop.time, e.yaw, e.b)
  const dwell = v.kind === 'bus' && e.b.bus ? 3 : e.b.stop ? 1 : 0
  const line = bounds(pop, v.kind)[2] + Math.max(0, Math.min(4, e.road.width * 0.5 - 2))
  if (pop.tickNo % 5 === 0) {
    const turn = next ? Math.abs(wrap(next.yaw - e.yaw)) : Math.PI
    const limit = turn > 0.55 ? Math.min(e.limit, Math.sqrt(24 + 6 * Math.max(0, end))) : e.limit
    const same = flow(pop, v, hero, center, p, limit, false)
    v.choice = same.acc
    if (e.lanes > 1 && end > 16 && (same.acc < 0 || same.siren) && v.idle <= 0) {
      for (const lane of [v.lane + 1, v.lane - 1]) {
        if (lane < 0 || lane >= e.lanes) continue
        const alternate = flow(pop, v, hero, center, along(e, v.s, lane), limit, false)
        if (
          alternate.safe &&
          alternate.gap > 3 + v.speed &&
          alternate.acc > same.acc + (same.siren ? -0.1 : 0.5)
        ) {
          v.lane = lane
          v.idle = 3
          break
        }
      }
    }
    // Claim the junction before reaching its centre. Don't stop halfway
    // across because the light changed or an opposing car arrived later.
    if (committed.get(v) !== e && end > 0.5) {
      const busy = (pop.reservations.get(e.b) ?? 0) > pop.time
      if (signal || v.wait < dwell || busy) {
        v.choice = Math.min(v.choice, idm(v.speed, limit, end - line, 0))
      } else if ((e.b.out.length > 2 || e.b.signal || e.b.stop) && end < line + 4 && same.gap > end) {
        committed.set(v, e)
        pop.reservations.set(e.b, pop.time + Math.min(3.1, end / Math.max(v.speed, 3) + 0.9))
      }
    }
    if (dist(p, hero.pose) < 16 && (hero.horn > 0 || hero.impact > 2)) v.panic = 0.85
    if (v.panic > 0) v.choice = Math.min(v.choice, -3)
  }
  if (v.speed < 0.45 && end < line + 3) v.wait += STEP
  v.idle -= STEP
  v.panic -= STEP
  accelerate(v)
  v.s += v.speed * STEP
  if (v.s >= e.length) {
    if (!next) {
      v.speed = 0
      v.stuck = 24
      return
    }
    committed.delete(v)
    v.edge = next
    v.lane = Math.min(v.lane, next.lanes - 1)
    v.s -= e.length
    v.wait = 0
    turns.delete(v)
  }
  const target = along(v.edge, v.s, v.lane)
  // Bound lateral motion when lanes change or lane widths differ between
  // adjoining segments. A stopped car should never slide sideways.
  const step = v.speed * STEP
  const sin = Math.sin(target.yaw),
    cos = Math.cos(target.yaw)
  const dx = target.x - p.x,
    dz = target.z - p.z
  const forward = Math.max(0, Math.min(step * 1.12, -dx * sin - dz * cos))
  const side = dx * cos - dz * sin
  const lateral = Math.sign(side) * Math.min(Math.abs(side), 2.25 * STEP, step * 0.45)
  const heading = target.yaw - Math.atan2(lateral, Math.max(step, 0.01))
  const yaw = p.yaw + wrap(heading - p.yaw) * Math.min(0.08, step * 0.27)
  const nextPose = {
    x: p.x - forward * sin + lateral * cos,
    z: p.z - forward * cos - lateral * sin,
    yaw,
  }
  // The front of a turning vehicle can swing into the parked title car
  // between IDM updates. Keep a staging gap even without Rapier contacts.
  if (pop.empty && Math.abs(hero.speed) < 0.15 && dist(nextPose, hero.pose) < 11) {
    const gap = bounds(pop, v.kind)[2] + bounds(pop, hero.model)[2] + 0.85
    const d = dist(nextPose, hero.pose)
    if (d < dist(p, hero.pose)) {
      v.speed = Math.min(v.speed, Math.sqrt(13 * Math.max(0, d - gap)))
      if (d < gap) {
        v.s -= step
        v.choice = 0
        return
      }
    }
  }
  v.p = nextPose
}
