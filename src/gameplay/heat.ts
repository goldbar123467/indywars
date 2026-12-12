import { dist, type Point } from '../world/graph'
export class Heat {
  level = 0
  contact = 0
  last: Point = { x: 0, z: 0 }
  unseen = 0
  capture = 0
  get radius() {
    return 60 + this.level * 25
  }
  get searching() {
    return this.level > 0 && this.unseen > 2
  }
  set(n: number, p: Point) {
    this.level = Math.max(0, Math.min(5, n))
    this.last = { ...p }
    this.unseen = this.capture = 0
    this.contact = 5
  }
  report(n: number, p: Point, witness: boolean) {
    if (!witness && !this.level) return
    this.set(Math.ceil(this.level + n), p)
  }
  tick(dt: number, p: Point, seen: boolean, stopped: boolean) {
    if (!this.level) return
    this.contact -= dt
    if (seen || this.contact > 0) {
      this.unseen = 0
      this.last = { ...p }
    } else this.unseen += dt
    this.capture = Math.max(0, this.capture + (stopped ? dt : -dt * 2))
    if (this.capture > 3) return 'arrest'
    if (this.unseen > (dist(p, this.last) > this.radius ? 6 : 20 + this.level * 4)) {
      this.set(0, p)
      return 'escape'
    }
  }
}
