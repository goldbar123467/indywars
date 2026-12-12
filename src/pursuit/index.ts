import type { Pose } from '../gameplay/drive'
import type { Car } from '../physics/car'
import { dist, shift, type Point } from '../world/graph'
import type { Population } from '../world/traffic'
import { PursuitDriver } from './driver'
import { waypoint } from './roads'
import { fly, roadblock } from './support'

type Unit = ReturnType<Population['driver']>
type Assignment = { rank: number; sweep?: Point; hold?: Point }

// The ground and air crews share one report. Only observation updates it.
// The real position is used separately for visibility and collision queries.
export class Pursuit {
  airContact = false
  private readonly driver: PursuitDriver
  private readonly assignments = new Map<Unit, Assignment>()
  private previous: Point | null = null
  private velocity = { x: 0, z: 0 }
  private sector = -1
  private block: Pose | null = null
  private level = 0

  constructor(private readonly pop: Population) {
    this.driver = new PursuitDriver(pop)
  }

  private observe(dt: number) {
    const { last, tracking } = this.pop.heat
    const v = this.velocity
    // Never infer velocity across a gap in observations or a respawn.
    if (tracking && this.previous && dist(last, this.previous) < 70 * dt) {
      const blend = Math.min(1, dt * 6)
      v.x += ((last.x - this.previous.x) / dt - v.x) * blend
      v.z += ((last.z - this.previous.z) / dt - v.z) * blend
    } else if (tracking) {
      v.x = v.z = 0
    }
    this.previous = tracking ? last : null
  }

  private assign(sector: number) {
    const { heat, blocked, net, cars } = this.pop
    const units = [...cars].filter((v) => v.police && !v.park)
    // Retain the lead car until another is clearly closer. Keep the order
    // stable during a sweep so crews don't trade destinations mid-search.
    if (sector < 0) {
      const score = (v: Unit) =>
        dist(v.p, heat.last) - (this.assignments.get(v)?.rank === 0 ? 9 : 0)
      units.sort((a, b) => score(a) - score(b))
    }
    let guard: Unit | undefined
    if (blocked && sector < 0 && units.length >= 3) {
      for (const v of units.slice(2)) {
        if (!guard || dist(v.p, blocked) < dist(guard.p, blocked)) guard = v
      }
    }
    this.assignments.clear()
    for (const [rank, unit] of units.entries()) {
      const task: Assignment = { rank }
      if (sector >= 0 && net.edges.length) {
        // First car visits the report itself. Other crews fan out onto
        // different streets, rotating to fresh locations every six seconds.
        const yaw = (rank * 2 * Math.PI) / units.length + sector * 1.93
        const radius = heat.radius * (0.32 + 0.18 * ((rank + sector) % 3))
        const sample = shift({ ...heat.last, yaw }, radius)
        task.sweep = rank === 0 && !sector ? heat.last : net.closest(sample).p
      } else if (blocked && unit === guard) {
        task.hold = shift(blocked, 6)
      }
      this.assignments.set(unit, task)
    }
    this.sector = sector
    this.level = heat.level
    this.block = blocked
  }

  tick(car: Car, center: Pose, dt: number) {
    const pop = this.pop
    const { heat } = pop
    this.airContact = false
    if (!pop.tickNo || pop.empty || !heat.level) {
      if (this.level || !pop.tickNo) {
        this.assignments.clear()
        this.previous = this.block = pop.heli = pop.blocked = null
        this.velocity.x = this.velocity.z = this.level = pop.blockadeTimer = 0
        this.sector = -1
      }
      if (pop.empty || !heat.level) return
    }
    this.observe(dt)
    this.airContact = fly(pop, center, dt)
    roadblock(pop, car, center, this.velocity, dt)
    const sector = heat.searching ? Math.floor(heat.unseen / 6) : -1
    if (
      sector !== this.sector ||
      heat.level !== this.level ||
      pop.blocked !== this.block ||
      pop.tickNo % 24 === 0
    ) this.assign(sector)
  }

  drive(v: Unit, hero: Car, center: Pose, dt: number) {
    if (!v.police) return false
    const { heat, net } = this.pop
    const task = this.assignments.get(v)
    if (!heat.level || !task || this.pop.empty) {
      v.speed = 0
      return true
    }
    const range = dist(v.p, heat.last)
    const stop = task.sweep ?? task.hold
    let target = stop ?? heat.last
    let speed = heat.level === 1 ? 17 : 19 + 4.5 * heat.level
    if (task.sweep) speed = 12 + heat.level
    if (v.kind === 'suv') speed = Math.min(speed, 33)
    if (!stop && heat.tracking && heat.level >= 2 && range > 15) {
      // Different horizons keep support cars from all chasing one bumper.
      const lead = Math.min((range - 15) / 34, 0.55 + task.rank * 0.48, 2.4)
      target = {
        x: heat.last.x + this.velocity.x * lead,
        z: heat.last.z + this.velocity.z * lead,
      }
    }
    const direct = dist(v.p, target) < 26 && this.pop.visible(v.p, target)
    const next = direct ? target : waypoint(net, v, target, dt)
    this.driver.drive(v, hero, center, next, speed, dt, stop ?? (!heat.tracking ? heat.last : undefined))
    return true
  }

  // Called inside Population's visible-and-stopped arrest logic. Measure
  // the gap to the body of a long vehicle instead of just its centre.
  canBook(v: Unit, hero: Car, center: Pose) {
    const d = dist(v.p, center)
    if (dist(hero.pose, center) > 0.4) return d < 5
    if (hero.elevation > 0.6) return false
    if (d < 5) return true
    const dx = (v.p.x - center.x) / d
    const dz = (v.p.z - center.z) / d
    const [width, , length] = this.pop.manifest[hero.model].colliders[0].max
    const sin = Math.sin(center.yaw)
    const cos = Math.cos(center.yaw)
    const across = Math.max(0, d * Math.abs(dx * cos - dz * sin) - width)
    const along = Math.max(0, d * Math.abs(dx * sin + dz * cos) - length)
    return Math.hypot(across, along) < this.pop.manifest[v.kind].colliders[0].max[2] + 0.7
  }
}
