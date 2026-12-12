import { wrap, type Pose } from '../gameplay/drive'
import type { Car, Model } from '../physics/car'
import { angle, dist, shift, type Point } from '../world/graph'
import type { Population } from '../world/traffic'

type Unit = NonNullable<ReturnType<Population['driver']>>
type Motion = {
  reverse: number
  retry: number
  detour: Point[]
  side: number
  turn: number
}

const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

export class PursuitDriver {
  private readonly motion = new WeakMap<Unit, Motion>()

  constructor(private readonly pop: Population) {}

  // Distances are measured from the bumper. The projected half-length of a
  // crossing bus is quite different from the length of one in the same lane.
  private clearance(v: Unit, hero: Car, center: Pose, p: Pose, direction: number) {
    const { manifest, cars, people } = this.pop
    const [width, , nose] = manifest[v.kind].colliders[0].max
    const sin = Math.sin(p.yaw)
    const cos = Math.cos(p.yaw)
    let gap = Infinity
    let lead = 0
    let queue = false
    const obstacle = (q: Pose, speed: number, kind?: Model, player = false) => {
      const dx = q.x - p.x
      const dz = q.z - p.z
      if (Math.abs(dx) > 60 || Math.abs(dz) > 60) return
      const forward = direction * (-dx * sin - dz * cos)
      if (forward < 0 || forward > gap + nose + 8) return
      const side = dx * cos - dz * sin
      const facing = Math.cos(q.yaw - p.yaw)
      const lateral = Math.sin(p.yaw - q.yaw)
      const bounds = kind && manifest[kind].colliders[0].max
      const w = bounds ? bounds[0] : 0.38
      const l = bounds ? bounds[2] : 0.38
      const margin = width + w * Math.abs(facing) + l * Math.abs(lateral) + 0.14
      const time = Math.min(0.8, forward / Math.max(4, Math.abs(v.speed)))
      const projected = side + lateral * speed * time
      if (Math.abs(side) > margin && Math.abs(projected) > margin && projected * side > 0) return
      const buffer = player ? (kind ? 0.16 : 0.9) : 0.68
      const room = forward - nose - l * Math.abs(facing) - w * Math.abs(lateral) - buffer
      if (room < gap) {
        gap = room
        lead = Math.max(0, direction * speed * facing)
        queue = !!kind && !player
      }
    }
    if (hero.elevation < 1) obstacle(hero.pose, hero.speed, hero.model, true)
    if (dist(hero.pose, center) > 0.4) obstacle(center, 0, undefined, true)
    for (const car of cars) if (car !== v) obstacle(car.p, car.speed, car.kind)
    for (const n of people) {
      obstacle(n.p, n.state === 'flee' ? 4.8 : n.state === 'walk' ? n.speed : 0)
    }
    return { gap, lead, queue }
  }

  private bypass(v: Unit, hero: Car, center: Pose, state: Motion) {
    for (const side of [state.side, -state.side]) {
      const flank = shift(v.p, 0, side * 3.3)
      const merge = shift(flank, 6)
      const end = shift(flank, 16)
      const paved = (q: Point) => {
        const road = this.pop.net.closest(q)
        return road.d < road.edge.road.width / 2 - 1.15
      }
      if (!paved(merge) || !paved(end)) continue
      if (!this.pop.visible(v.p, merge) || !this.pop.visible(flank, end)) continue
      if (this.clearance(v, hero, center, flank, 1).gap < 15) continue
      if (this.clearance(v, hero, center, flank, -1).gap < 6) continue
      state.detour = [merge, end]
      state.side = side
      return true
    }
    return false
  }

  // Population owns previous poses and submits the kinematic transform once
  // after this step. A route change must never teleport a car to a new edge.
  drive(
    v: Unit,
    hero: Car,
    center: Pose,
    waypoint: Point,
    speed: number,
    dt: number,
    stopAt?: Point,
  ): void {
    let state = this.motion.get(v)
    if (!state) {
      state = { reverse: 0, retry: 0, detour: [], side: -1, turn: 0 }
      this.motion.set(v, state)
    }
    const p = v.p
    const remaining = stopAt ? Math.max(0, dist(p, stopAt) - 0.55) : Infinity
    const near = dist(p, center)
    state.retry -= dt
    state.reverse -= dt
    if (remaining < 6 || near < 7) {
      state.detour.length = 0
      state.reverse = 0
    }
    while (state.detour.length && dist(p, state.detour[0]) < 1.8) state.detour.shift()
    const target = state.detour[0] ?? waypoint
    const reversing = state.reverse > 0
    const direction = reversing ? -1 : 1
    const error = dist(p, target) < 0.1 ? 0 : wrap(angle(p, target) - p.yaw)
    const turn = reversing ? state.side * 0.88 : error
    const rate = Math.min(2.1, 0.38 + Math.abs(v.speed) * 0.32, 18 / Math.max(1, Math.abs(v.speed)))
    state.turn += clamp(clamp(turn * 3.6, rate) - state.turn, dt * 9)
    const yaw = wrap(p.yaw + state.turn * dt)
    const heading = { ...p, yaw }
    const flow = this.clearance(v, hero, center, heading, direction)
    const [width, , nose] = this.pop.manifest[v.kind].colliders[0].max
    const corner = Math.max(2.6, speed / (1 + 3.2 * error * error))
    let desired = reversing ? 3.5 : Math.min(speed, corner, state.detour.length ? 8 : Infinity)
    let gap = Math.max(0, Math.min(remaining, flow.gap))
    // A speed cap based on relative braking distance lets the unit follow a
    // moving vehicle without repeatedly surging into its back bumper.
    desired = Math.min(desired, Math.sqrt(17 * remaining), Math.sqrt(flow.lead ** 2 + 17 * gap))
    const sight = nose + 0.6 + Math.abs(v.speed) * 0.43
    const wall = !this.pop.visible(p, shift(heading, direction * sight))
    if (wall) desired = 0
    const braking = Math.abs(v.speed) > desired || v.speed * direction < 0
    v.speed += clamp(direction * desired - v.speed, dt * (braking ? 12 : v.kind === 'suv' ? 5.3 : 6.7))
    if (v.speed * direction < 0) v.speed = 0
    const next = shift(heading, clamp(v.speed * dt, gap))
    const space = this.pop.space
    if (
      space &&
      (space.blocked(shift(next, direction * nose, width)) ||
        space.blocked(shift(next, direction * nose, -width)))
    ) {
      gap = 0
    }
    if (gap <= 0 || (wall && !this.pop.visible(p, shift(next, direction * nose)))) {
      v.speed = 0
    } else if (Math.abs(v.speed) > 0.01) {
      v.p = next
    }
    const holding = remaining < 0.1 || near < 5 || speed <= 0
    v.stuck = !holding && Math.abs(v.speed) < 0.35 ? v.stuck + dt : 0
    if (reversing || state.retry > 0 || holding || near < 7 || remaining < 6) return
    if (v.stuck > 0.65 || (flow.queue && flow.lead < 2 && flow.gap < 12)) {
      state.retry = 1.7
      state.detour.length = 0
      const pass = flow.queue && this.bypass(v, hero, center, state)
      if (v.stuck > 0.65 && (!pass || flow.gap < 4)) {
        if (!pass) state.side = -state.side
        state.reverse = 1.05
      }
    }
  }
}
