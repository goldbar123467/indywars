import { wrap, type Pose } from '../gameplay/drive'
import type { Car } from '../physics/car'
import { angle, dist, shift, towards, type Point } from '../world/graph'
import type { Population } from '../world/traffic'

// The map and scene both read the same two poses from Population.
// Arrival, movement, visibility and impacts run on the fixed simulation step.
export function fly(pop: Population, center: Point, dt: number) {
  const { heat } = pop
  if (heat.level < 4) {
    pop.heli = null
    return false
  }
  const orbit = pop.time * 0.42
  const radius = heat.searching ? 45 + 25 * Math.sin(pop.time * 0.31) : 30
  const origin = { ...heat.last, yaw: orbit }
  const goal = shift(origin, radius)
  const current = pop.heli ?? shift(origin, 114)
  const distance = dist(current, goal)
  const step = Math.min(heat.level === 5 ? 39 : 33, 13 + distance * 0.65) * dt
  const next = towards(current, goal, Math.min(1, step / Math.max(0.001, distance)))
  const yaw = current.yaw + wrap(angle(next, heat.last) - current.yaw) * Math.min(1, dt * 3)
  pop.heli = { ...next, yaw }
  // Only the contact query sees the actual player position. A lost aircraft
  // circles the last report and can fall behind a fast car or lose it at a turn.
  return dist(next, center) < 61 && pop.visible(next, center)
}

function site(pop: Population, velocity: Point) {
  const { last } = pop.heat
  const speed = Math.hypot(velocity.x, velocity.z)
  if (speed < 6) return null
  const course = { ...last, yaw: Math.atan2(-velocity.x, -velocity.z) }
  const lead = Math.max(90, Math.min(165, speed * 4.5))
  for (const range of [lead, lead + 22, lead - 18]) {
    const { edge, p, d } = pop.net.closest(shift(course, range))
    if (d > 13 || edge.road.width < 7 || dist(p, last) < Math.max(72, speed * 2.8)) continue
    if (Math.abs(Math.cos(course.yaw - p.yaw)) < 0.78 || pop.space?.blocked(p)) continue
    if (edge.one && Math.cos(course.yaw - p.yaw) < 0) continue
    if (!pop.visible(shift(p, 0, -2.5), shift(p, 0, 2.5))) continue
    let clear = true
    for (const car of pop.cars) if (dist(car.p, p) < 9) clear = false
    if (clear) return p
  }
  return null
}

function overlaps(car: Car, block: Pose) {
  const x = car.pose.x - block.x
  const z = car.pose.z - block.z
  const sin = Math.sin(block.yaw)
  const cos = Math.cos(block.yaw)
  return Math.abs(x * cos - z * sin) < 3.2 && Math.abs(x * sin + z * cos) < 1.9
}

export function roadblock(pop: Population, car: Car, center: Point, velocity: Point, dt: number) {
  const { heat } = pop
  if (heat.level < 3 || !pop.net.edges.length) {
    pop.blocked = null
    pop.blockadeTimer = 0
    return
  }
  pop.blockadeTimer = Math.max(0, pop.blockadeTimer - dt)
  if (pop.blocked && (pop.blockadeTimer <= 4 || heat.unseen > 7)) pop.blocked = null
  if (!pop.blockadeTimer && heat.tracking) {
    pop.blocked = site(pop, velocity)
    pop.blockadeTimer = pop.blocked ? 32 - 3 * heat.level : 1
    if (pop.blocked) pop.events.emit('message', 'CCPD  /  Roadblock ahead')
  }
  if (!pop.blocked || car.elevation > 0.6 || dist(car.pose, center) > 0.4) return
  if (Math.abs(car.speed) < 2 || !overlaps(car, pop.blocked)) return
  pop.blocked = null
  const v = car.body.linvel()
  car.body.setLinvel({ x: v.x * 0.48, y: v.y, z: v.z * 0.48 }, true)
  car.hp = Math.max(0, car.hp - 18)
  pop.events.emit('message', 'Roadblock  /  Vehicle damaged')
  pop.events.emit('impact', car.pose)
}
