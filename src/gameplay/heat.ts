import { dist, type Point } from '../world/graph'

const MAX_HEAT = 5
const CONTACT_GRACE = 2
const INCIDENT_WINDOW = 2

export class Heat {
  level = 0
  contact = 0
  last: Point = { x: 0, z: 0 }
  unseen = 0
  capture = 0
  private visible = false
  private incidentTime = 0
  private incidentSeverity = 0
  private flight = 0

  get tracking() {
    return this.level > 0 && this.visible
  }
  get radius() {
    return 60 + this.level * 25
  }
  get searching() {
    return this.level > 0 && this.contact === 0
  }

  private sighting(p: Point) {
    this.last = { x: p.x, z: p.z }
    this.unseen = 0
    this.contact = CONTACT_GRACE
  }

  set(n: number, p: Point) {
    this.level = Number.isFinite(n) ? Math.max(0, Math.min(MAX_HEAT, Math.floor(n))) : 0
    this.visible = false
    this.incidentTime = this.incidentSeverity = 0
    this.capture = this.flight = 0
    this.sighting(p)
    if (!this.level) this.contact = 0
  }

  report(n: number, p: Point, witness: boolean) {
    if ((!witness && !this.tracking) || !Number.isFinite(n) || n <= 0) return
    // One collision can generate several reports. Charge only the largest
    // severity in a short burst, without restarting an arrest in progress.
    if (this.incidentTime === 0) {
      this.incidentTime = INCIDENT_WINDOW
      this.incidentSeverity = 0
    }
    const severity = Math.ceil(n)
    if (severity > this.incidentSeverity) {
      this.level = Math.min(MAX_HEAT, this.level + severity - this.incidentSeverity)
      this.incidentSeverity = severity
      this.flight = 0
    }
    this.sighting(p)
  }

  tick(dt: number, p: Point, seen: boolean, stopped: boolean) {
    if (!this.level) return
    this.incidentTime = Math.max(0, this.incidentTime - dt)
    // Only continuous observation counts as flight. Reacquisition across
    // a gap must not turn the distance from the last report into speed.
    const fleeing = seen && this.tracking && !stopped && dist(p, this.last) > 2 * dt
    this.visible = seen
    if (seen) this.sighting(p)
    else {
      this.contact = Math.max(0, this.contact - dt)
      this.unseen += dt
    }
    if (this.level < MAX_HEAT) {
      this.flight = Math.max(0, this.flight + (fleeing ? dt : -2 * dt))
      if (this.flight >= 22 + 6 * this.level) {
        this.level++
        this.flight = 0
      }
    }

    // Population supplies stopped only when a ground unit is within reach.
    this.capture = Math.max(0, this.capture + (seen && stopped ? dt : -2 * dt))
    if (this.capture >= 3) return 'arrest'
    if (!this.searching) return
    const outside = dist(p, this.last) > this.radius
    if (this.unseen >= (outside ? 5 + this.level : 20 + this.level * 4)) {
      this.set(0, p)
      return 'escape'
    }
  }
}
