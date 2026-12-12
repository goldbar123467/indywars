import { wrap, type Pose } from '../gameplay/drive'
import type { Car, Model } from '../physics/car'
import { angle, shift, type Point } from '../world/graph'
import type { Population } from '../world/traffic'
import { clearGround } from './clearance'
import { nextStep, turnBack } from './sidewalks'
import type { Ped } from './types'

const squared = (p: Point, q: Point) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2

// Keep right on a head-on approach. Once abreast, stay on the same side
// until clear instead of repeatedly changing which way to pass.
function passing(p: Point, sin: number, cos: number, other: Point) {
  const dx = other.x - p.x,
    dz = other.z - p.z
  const forward = -dx * sin - dz * cos
  if (forward < -0.1 || forward > 1.9) return 0
  const across = dx * cos - dz * sin
  return (across > 0.12 ? 1 : -1) * Math.max(0, 0.96 - Math.abs(across)) * (1.9 - forward)
}

// A stationary vehicle is a rectangle, while moving traffic sweeps a
// corridor. Walkers already in the lane may still step out of its way.
function inTraffic(pop: Population, from: Point, to: Point, p: Pose, kind: Model, speed: number) {
  const dx = to.x - p.x,
    dz = to.z - p.z
  if (Math.abs(dx) > 7 + Math.abs(speed) || Math.abs(dz) > 7 + Math.abs(speed)) return false
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  const bounds = pop.manifest[kind]?.colliders[0]?.max
  const width = (bounds?.[0] ?? 1) + 0.41
  const side = Math.abs(dx * cos - dz * sin)
  if (side >= width) return false
  const length = (bounds?.[2] ?? 2.4) + 0.42
  const forward = -dx * sin - dz * cos
  const x = from.x - p.x,
    z = from.z - p.z
  const lastSide = Math.abs(x * cos - z * sin)
  const lastForward = -x * sin - z * cos
  if (Math.abs(forward) < length) {
    return (
      Math.max(side - width, Math.abs(forward) - length) <=
      Math.max(lastSide - width, Math.abs(lastForward) - length)
    )
  }
  return lastSide > side && forward * speed > 0 && Math.abs(forward) < length + Math.abs(speed) * 0.9
}

function open(pop: Population, ped: Ped, car: Car, center: Pose, to: Pose) {
  const p = ped.p
  if (car.elevation < 1 && inTraffic(pop, p, to, car.pose, car.model, car.speed)) return false
  for (const v of pop.cars) {
    if (inTraffic(pop, p, to, v.p, v.kind, v.speed)) return false
  }
  if (center !== car.pose && squared(to, center) < 0.68 ** 2 && squared(to, center) < squared(p, center))
    return false
  for (const other of pop.people) {
    if (ped === other) continue
    const d = squared(other.p, to)
    if (d < 0.61 ** 2 && d < squared(other.p, p)) return false
  }
  return clearGround(pop.world, pop.space, to)
}

function pause(ped: Ped) {
  if (ped.state !== 'flee') {
    ped.state = 'idle'
    ped.timer = 0.24 + ped.offset * 0.1
  }
}

const turns = [0, -0.78, 0.78, -1.47, 1.47]
export function walk(pop: Population, ped: Ped, car: Car, center: Pose, dt: number) {
  const target = nextStep(pop, ped, dt)
  ped.pace ??= ped.speed
  const pace = ped.cross ? Math.max(1.78, ped.pace) : ped.pace
  ped.speed += (pace - ped.speed) * Math.min(1, dt * 5)
  if (!target) {
    pause(ped)
    return
  }
  const p = ped.p
  const heading = angle(p, target)
  const sin = Math.sin(heading),
    cos = Math.cos(heading)
  let steer = center !== car.pose ? passing(p, sin, cos, center) : 0
  for (const other of pop.people) {
    if (ped !== other && squared(p, other.p) < 4.8) steer += passing(p, sin, cos, other.p)
  }
  const aim = heading + Math.max(-1, Math.min(1, steer))
  const stride = (ped.state === 'flee' ? 4.8 : ped.speed) * dt
  for (const turn of turns) {
    const direction = aim + turn
    const error = wrap(direction - p.yaw)
    const to = shift({ ...p, yaw: direction }, stride * Math.max(0.15, Math.cos(error)))
    if (!open(pop, ped, car, center, to)) continue
    to.yaw = p.yaw + Math.max(-6 * dt, Math.min(6 * dt, error * dt * 10))
    ped.p = to
    // Don't spend the whole trip sliding along an impassable barrier.
    if (Math.cos(direction - heading) > 0.2) {
      ped.stopAt = undefined
      return
    }
    break
  }
  if (ped.p === p) pause(ped)
  ped.stopAt ??= pop.time
  if (pop.time - ped.stopAt > (ped.cross ? 4 : 1.6)) {
    turnBack(ped)
    ped.stopAt = undefined
  }
}
