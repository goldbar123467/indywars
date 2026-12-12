import type { Game } from '../gameplay/game'
import { at, names, type Place } from '../gameplay/locations'
import { dist, type Point } from '../world/graph'
import { savedOrder, type Calendar, type Opportunity } from './calendar'

// Saved with the slot, separate from the story unlock list. One timestamp per route.
type Progress = Game['progress'] & { favors?: Record<string, number>; pendingFavor?: string }
type Offer = { job: Opportunity; pickup: Point; drop: Point }
type Run = Offer & {
  owner: Progress
  epoch: number
  arrived: boolean
  stopped: number
  resumeUntil?: number
}
const pickupRadius = 40
const dropRadius = 25
const approachRadius = 85
const repeatDelay = 600

export class Encounters {
  private nearby: Offer | null = null
  private suggested = ''
  private run: Run | null = null
  private scanIn = 0
  private shift?: readonly Opportunity[]
  private forecast = ''
  private readonly curbs = new Map<Place, Point>()

  constructor(private readonly game: Game) {}

  get active() {
    return this.run !== null
  }

  get tip(): string {
    if (this.active || this.nearby || this.game.waypoint || !this.available || this.game.transition)
      return ''
    return this.suggested
  }

  reset() {
    const owner: Progress = this.game.progress
    const job = savedOrder(owner.pendingFavor)
    this.end()
    this.curbs.clear()
    this.shift = undefined
    this.scanIn = 0
    delete owner.pendingFavor
    if (!job || (job.story && !owner.done.includes('story-' + job.story))) return
    const last = owner.favors?.[job.id]
    if (last !== undefined && owner.stats.playSeconds - last < repeatDelay) return
    // A loaded save can offer to resume, but it must never silently set a GPS pin.
    owner.pendingFavor = job.id
    this.run = {
      job,
      owner,
      pickup: this.curb(job.from),
      drop: this.curb(job.to),
      epoch: this.game.epoch,
      arrived: false,
      stopped: 0,
      resumeUntil: owner.stats.playSeconds + 30,
    }
  }

  private end() {
    // A new user pin takes priority, even if it has the same coordinates.
    if (this.run && this.game.waypoint === this.run.drop) this.game.waypoint = null
    if (this.run) delete this.run.owner.pendingFavor
    this.run = null
    this.nearby = null
    this.suggested = ''
    this.scanIn = 8
  }

  private get available() {
    const { driving, car, mission, heat, progress, sinking, banner, wreck } = this.game
    return (
      driving &&
      !mission &&
      !heat.level &&
      !sinking &&
      !banner &&
      !wreck &&
      car.hp > 0 &&
      progress.health > 0
    )
  }

  private get slow() {
    const { speed, slip, elevation } = this.game.car
    return Math.abs(speed) < 2 && Math.abs(slip) < 2 && elevation < 0.1
  }

  private curb(place: Place) {
    let point = this.curbs.get(place)
    if (!point) {
      const anchor = at(place)
      point = this.game.net.edges.length ? this.game.net.closest(anchor).p : anchor
      this.curbs.set(place, point)
    }
    return point
  }

  private scan(calendar: Calendar, weather: string) {
    const { pose, progress } = this.game
    const { favors }: Progress = progress
    const wet = weather === 'rain' || weather === 'thunderstorm' || weather === 'snow'
    this.shift = calendar.offers
    this.forecast = weather
    this.scanIn = 0.25
    let best = 1800
    this.nearby = null
    this.suggested = ''
    let closest: Offer | undefined
    for (const job of calendar.offers) {
      if (job.weather && job.weather !== (wet ? 'wet' : 'dry')) continue
      if (job.story && !progress.done.includes('story-' + job.story)) continue
      const last = favors?.[job.id]
      if (last !== undefined && progress.stats.playSeconds - last < repeatDelay) continue
      const pickup = this.curb(job.from)
      const distance = dist(pose, pickup)
      if (distance >= best) continue
      const drop = this.curb(job.to)
      if (dist(pickup, drop) <= pickupRadius + dropRadius) continue
      closest = { job, pickup, drop }
      best = distance
    }
    if (!closest) return
    if (best <= approachRadius) this.nearby = closest
    else {
      const { from, title, reward } = closest.job
      this.suggested = `${calendar.weekday} · ${title} pays $${reward}. Pull over near ${names[from]}.`
    }
  }

  get prompt(): string {
    if (!this.available || this.game.transition) return ''
    const { pose, waypoint } = this.game
    if (this.run) {
      const { job, drop, arrived } = this.run
      if (this.run.resumeUntil !== undefined)
        return waypoint ? '' : `E  Resume ${job.title} → ${names[job.to]} · $${job.reward}`
      if (waypoint !== (arrived ? null : drop)) return ''
      if (dist(pose, drop) > approachRadius) return `${job.title} · Drive to ${names[job.to]} and stop`
      return `Stop at ${names[job.to]} · $${job.reward}`
    }
    if (!this.nearby || waypoint) return ''
    const { job, pickup } = this.nearby
    const distance = dist(pose, pickup)
    if (distance > approachRadius) return ''
    if (distance > pickupRadius || !this.slow)
      return `Pull over near ${names[job.from]} · $${job.reward}`
    return `E  ${job.title} → ${names[job.to]} · $${job.reward}`
  }

  interact(): boolean {
    const game = this.game
    if (game.waypoint || game.transition || !this.available) return false
    if (this.run?.resumeUntil !== undefined && game.epoch === this.run.epoch) {
      this.run.resumeUntil = undefined
      game.waypoint = this.run.drop
      return true
    }
    const offer = this.nearby
    if (!offer || !this.slow) return false
    if (dist(game.pose, offer.pickup) > pickupRadius) return false
    this.nearby = null
    this.run = { ...offer, owner: game.progress, epoch: game.epoch, arrived: false, stopped: 0 }
    this.run.owner.pendingFavor = offer.job.id
    game.waypoint = offer.drop
    const { contact, offer: request, to } = offer.job
    game.events.emit('message', `${contact} / ${request} Stop at ${names[to]}.`)
    return true
  }

  tick(dt: number, calendar: Calendar, weather: string) {
    const game = this.game
    const run = this.run
    if (!run) {
      this.scanIn -= dt
      if (!this.available || game.waypoint) {
        this.nearby = null
        this.suggested = ''
      } else if (this.scanIn <= 0 || this.shift !== calendar.offers || this.forecast !== weather) {
        this.scan(calendar, weather)
      }
      return
    }

    const { pose, waypoint, progress, events } = game
    const { job, drop, owner, epoch, arrived, resumeUntil } = run
    // Game.reset advances the epoch on fast travel, vehicle replacement and recovery.
    const expectedPin = arrived || resumeUntil !== undefined ? null : drop
    if (!this.available || progress !== owner || game.epoch !== epoch || waypoint !== expectedPin) {
      this.end()
      if (!game.driving && !game.mission && !game.heat.level && progress === owner)
        events.emit('message', `${job.title} canceled · You left the vehicle`)
      return
    }
    if (resumeUntil !== undefined) {
      if (progress.stats.playSeconds >= resumeUntil) this.end()
      return
    }
    const distance = dist(pose, drop)
    // Consume our own pin just before Game.tick would clear it at 12 m. Leave room to brake.
    if (!arrived && distance < 14) {
      game.waypoint = null
      run.arrived = true
    }
    if (arrived && distance > approachRadius) {
      this.end()
      events.emit('message', `${job.title} canceled · Missed the stop`)
      return
    }
    run.stopped = distance <= dropRadius && this.slow && !game.transition ? run.stopped + dt : 0
    if (run.stopped < 0.5) return

    this.end()
    owner.favors = { ...owner.favors, [job.id]: progress.stats.playSeconds }
    progress.cash += job.reward
    events.emit('sound', 'reward')
    events.emit('message', `+$${job.reward} · ${job.contact} / ${job.thanks}`)
    events.emit('autosave', true)
  }
}
