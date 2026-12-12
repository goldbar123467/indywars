import type { Ped } from '../crowd/types'
import { angle, dist, shift, type Point } from '../world/graph'
import { wrap } from './drive'
import type { Game } from './game'

export type TagPoint = Point & { y: number }
export type Tag = {
  kind: 'Melee' | 'Pulse' | 'Burst' | 'Mug'
  start: TagPoint
  end: TagPoint
  result: 'miss' | 'tag' | 'tumble' | 'cash'
  value: number
}
const capacity = 90
const chargeTime = 1.12
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
const down = (ped: Ped) => ped.state === 'knockdown' || ped.state === 'get_up'

export class Encounters {
  cooldown = 0
  reloading = 0
  hit = 0
  private epoch = -1
  private robbed = new WeakSet<Ped>()
  private lastTag = new WeakMap<Ped, number>()
  private lastReport = -Infinity
  private lastAttempt = -Infinity
  private hold = 0
  private burst = 0
  private delay = 0
  private focus: Ped | null = null
  private pending: Tag[] = []
  constructor(private readonly game: Game) {}

  get locked() {
    return !!this.focus
  }
  get target() {
    return this.focus?.p ?? null
  }
  get charge() {
    return this.reloading ? 1 - this.reloading / chargeTime : 1
  }
  get prompt() {
    return this.closeNeighbor() ? 'G   Mug' : ''
  }

  take() {
    const tags = this.pending
    this.pending = []
    return tags
  }
  private reset() {
    this.epoch = this.game.epoch
    this.robbed = new WeakSet()
    this.lastTag = new WeakMap()
    this.lastReport = this.lastAttempt = -Infinity
    this.cooldown = this.reloading = this.hit = this.hold = this.delay = this.burst = 0
    this.focus = null
    this.pending = []
  }
  private canAct() {
    const { driving, transition, failed, walker, mission } = this.game
    return (
      !driving && !transition && !failed && walker.water < 0.4 && mission?.step?.type !== 'cutsceneShot'
    )
  }
  private closeNeighbor() {
    const { pop, pose } = this.game
    if (!this.canAct() || pop.time - this.lastAttempt < 1.35) return null
    let best: Ped | null = null,
      range = 2.65
    for (const n of pop.people) {
      const d = dist(n.p, pose)
      if (d >= range || down(n) || this.robbed.has(n) || n.state === 'flee' || !pop.visible(pose, n.p))
        continue
      best = n
      range = d
    }
    return best
  }
  mug() {
    if (this.epoch !== this.game.epoch) this.reset()
    const { walker, events, pop, progress, pose } = this.game
    const n = this.closeNeighbor()
    if (!n) return false
    const value = 16 + Math.floor(n.offset * 43)
    this.robbed.add(n)
    this.lastAttempt = this.lastReport = pop.time
    this.cooldown = 0.61
    this.burst = 0
    walker.pose.yaw = angle(pose, n.p)
    walker.play('wave', 0.62)
    progress.cash += value
    // Use the same witness and response path as vehicle incidents.
    events.emit('crime', 1)
    pop.scare(pose, 12)
    n.state = 'flee'
    n.timer = 6.8
    events.emit('sound', 'collect')
    events.emit('message', 'Cash taken   +$' + value)
    this.pending.push({
      kind: 'Mug',
      start: { ...pose, y: 1 },
      end: { ...n.p, y: 1.4 },
      result: 'cash',
      value,
    })
    return true
  }
  reload() {
    if (this.epoch !== this.game.epoch) this.reset()
    const { mode, ammo, events } = this.game
    if (!this.canAct() || mode === 'Melee' || this.reloading || ammo >= capacity) return false
    this.reloading = chargeTime
    this.burst = 0
    events.emit('sound', 'click')
    events.emit('message', 'Recharging ' + mode)
    return true
  }

  // Measure offset from the walking camera's center line in game space.
  // Both the preview ring and the eventual tag use this exact selection.
  private select(ranged: boolean): Ped | null {
    const { input, pop, walker } = this.game
    const { pose } = walker
    const origin = ranged ? shift({ ...pose, yaw: input.orbit }, 0, 0.59) : pose
    const assist = input.connected && input.gamepad
    let best: Ped | null = null,
      score = Infinity
    for (const n of pop.people) {
      if (down(n)) continue
      const d = dist(origin, n.p)
      if (d > (ranged ? 42 : 2.46)) continue
      const dx = Math.abs(wrap(angle(origin, n.p) - input.orbit))
      const center = 1.57 + walker.y + Math.tan(input.pitch - 0.035) * d
      const dy = ranged ? Math.max(0, Math.abs(center - 1.09) - 0.73) : 0
      const tolerance = ranged ? Math.atan2(0.56, d) + (assist ? 0.183 : 0.048) : 1.25
      if (dx > tolerance || dy > (assist ? 1.5 : 0.4) + d * (assist ? 0.085 : 0.017)) continue
      const rank = ranged ? dx / tolerance + dy * 0.23 + d / 155 : d + dx * 0.3
      if (rank < score && pop.visible(pose, n.p)) {
        score = rank
        best = n
      }
    }
    return best
  }
  private tag(kind: Tag['kind']) {
    const { input, walker, pop, events } = this.game
    const ranged = kind !== 'Melee'
    if (ranged && this.game.ammo <= 0) {
      this.reload()
      return
    }
    const n = this.focus
    const stance = { ...walker.pose, yaw: input.orbit }
    const origin = shift(stance, 0.68, 0.22)
    const start = { ...origin, y: walker.y + 1.33 }
    const range = ranged ? 29 : 1.9
    const end = n
      ? { ...n.p, y: 1.19 }
      : {
          ...shift(stance, range, 0.59),
          y: Math.max(0.13, walker.y + 1.57 + range * Math.tan(input.pitch - 0.035)),
        }
    const effect: Tag = { kind, start, end, result: 'miss', value: 0 }
    if (ranged) {
      this.game.ammo--
      walker.play('shoot', kind === 'Burst' ? 0.21 : 0.33)
      this.hold = 0.43
      events.emit('sound', 'click')
    } else {
      walker.pose.yaw = n ? angle(walker.pose, n.p) : input.orbit
      walker.play('punch', 0.5)
    }
    events.emit('sound', 'swing')
    if (n) {
      const stagger = pop.time - (this.lastTag.get(n) ?? -Infinity) < 2.05
      this.lastTag.set(n, pop.time)
      if (pop.time - this.lastReport > 1.15) {
        this.lastReport = pop.time
        events.emit('crime', 1)
      }
      pop.scare(n.p, 14)
      n.state = stagger ? 'knockdown' : 'hit'
      n.timer = stagger ? 2.42 : 0.63
      effect.result = stagger ? 'tumble' : 'tag'
      this.hit = 0.26
      events.emit('sound', 'hit')
      if (stagger) this.focus = null
    }
    if (this.pending.length < 16) this.pending.push(effect)
    if (ranged && !this.game.ammo) this.reload()
  }

  tick(dt: number) {
    const { input, mode, walker, events } = this.game
    if (this.epoch !== this.game.epoch) this.reset()
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.hit = Math.max(0, this.hit - dt)
    this.hold = Math.max(0, this.hold - dt)
    this.delay = Math.max(0, this.delay - dt)
    if (mode !== 'Burst') this.burst = 0
    if (!this.canAct()) {
      this.focus = null
      this.game.aiming = false
      this.burst = 0
      return
    }
    if (this.reloading) {
      this.reloading = Math.max(0, this.reloading - dt)
      if (!this.reloading) {
        this.game.ammo = capacity
        events.emit('sound', 'collect')
      }
    }
    const ranged = mode === 'Pulse' || mode === 'Burst'
    const engaged = input.fire || this.burst > 0 || this.hold > 0
    this.game.aiming = ranged && (input.aiming || engaged)
    this.focus = engaged || this.game.aiming ? this.select(ranged) : null
    if (this.focus && this.game.aiming && input.connected && input.gamepad) {
      const focus = shift({ ...walker.pose, yaw: input.orbit }, 0, 0.59)
      input.orbit += clamp(wrap(angle(focus, this.focus.p) - input.orbit), -dt * 1.65, dt * 1.65)
    }
    if (ranged && this.reloading) return
    if (this.burst > 0) {
      if (!this.delay) {
        this.burst--
        this.delay = 0.084
        this.tag('Burst')
      }
      return
    }
    if (this.cooldown || !input.fire) return
    this.cooldown = mode === 'Burst' ? 0.48 : mode === 'Pulse' ? 0.31 : 0.52
    if (mode === 'Burst') {
      this.burst = 2
      this.delay = 0.084
    }
    this.tag(mode === 'Burst' ? 'Burst' : mode === 'Pulse' ? 'Pulse' : 'Melee')
  }
}
