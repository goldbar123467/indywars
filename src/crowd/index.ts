import type { Game } from '../gameplay/game'
import type { Place } from '../gameplay/locations'
import { angle, dist, towards, type Point } from '../world/graph'
import { Encounters } from './encounters'
import { StreetSpace } from './clearance'
import { localName, reactionLine, talkLine } from './locals'
import { dress, neighborhood } from './neighborhood'
import { Reactions } from './reactions'
import { Routines } from './routines'
import { available, type Context, type Neighbor, type Ped } from './types'

type Contact = Neighbor & { name: string; action?: string }
const reach = 3.6
const compass = ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE']

export class Crowd {
  private readonly encounters = new Encounters()
  private readonly routines = new Routines()
  private readonly reactions: Reactions
  private readonly near: Neighbor[] = []
  private readonly visits = new WeakMap<Ped, number>()
  private readonly names = new WeakMap<Ped, string>()
  private pin: { point: Point; place: Place } | null = null
  private contact: Contact | null = null
  private context: Context | null = null
  private time = 0
  private nextScan = 0
  private nextTalk = 0
  private nextWave = 0
  private lastId = 0
  private sequence = 0

  constructor(private readonly game: Game) {
    this.reactions = new Reactions(game)
    game.pop.space = new StreetSpace(game.map)
    game.pop.shops = () => game.shops
    // Match the camera controls without making simulation depend on Three.
    game.pop.heading = () => (game.driving ? game.car.pose.yaw + game.input.orbit : game.walker.heading)
  }

  reset(): void {
    this.contact = this.context = null
    this.near.length = 0
    this.nextScan = this.nextTalk = this.nextWave = this.time
    this.routines.reset()
    this.reactions.reset()
    // A recovery can preserve an existing pin. A user pin always takes priority.
    if (this.game.waypoint !== this.pin?.point) this.pin = null
  }

  private get onFoot() {
    const g = this.game
    return (
      !g.driving &&
      !g.transition &&
      !g.aiming &&
      !g.mission &&
      !g.banner &&
      !g.heat.level &&
      !g.service &&
      g.progress.health > 0
    )
  }

  private get current() {
    const n = this.contact
    if (!n || !this.onFoot || !available(n.ped) || this.game.pop.people.rows.get(n.id) !== n.ped)
      return null
    return n
  }

  get prompt(): string {
    const n = this.current
    if (!n || this.time < this.nextTalk) return ''
    const distance = dist(this.game.pose, n.ped.p)
    if (distance > reach) {
      if (!n.action) return ''
      const bearing = Math.round((angle(this.game.pose, n.ped.p) * 4) / Math.PI)
      return 'Approach ' + n.name + ' · ' + Math.ceil(distance) + ' m ' + compass[(bearing + 8) % 8]
    }
    return n.action ? 'E   ' + n.action + ' · ' + n.name : 'E   Talk to ' + n.name
  }

  interact(): boolean {
    const n = this.current,
      c = this.context
    if (!n || !c || dist(this.game.pose, n.ped.p) > reach) return false
    const { events, pop, pose, progress } = this.game
    if (!pop.visible(pose, n.ped.p)) return false
    if (this.time < this.nextTalk) return true
    const { id, ped, name } = n
    let line: string
    if (n.action) {
      const reply = this.encounters.interact(c, progress)
      if (!reply) return false
      line = reply.line
      n.action = undefined
      if (reply.destination && !this.game.waypoint) {
        // The center of pit lane reserves E for taking the race car. Meet
        // the sign carrier near the approach from the Oval instead.
        const goal = this.game.goal(reply.destination)
        const point = reply.destination === 'pit' ? towards(goal, this.game.goal('speedway'), 0.3) : goal
        this.pin = { place: reply.destination, point }
        this.game.waypoint = point
      }
      if (this.pin && this.pin.place === reply.completed && this.game.waypoint === this.pin.point) {
        this.game.waypoint = this.pin = null
      }
      events.emit('message', reply.message)
      events.emit('sound', reply.destination ? 'collect' : 'reward')
      events.emit('autosave', true)
    } else {
      const visit = this.visits.get(ped) ?? 0
      line = talkLine(id, c, visit)
      this.visits.set(ped, visit + 1)
    }
    this.names.set(ped, name)
    ped.p = { ...ped.p, yaw: angle(ped.p, pose) }
    ped.state = 'talk'
    ped.timer = 4.6
    this.nextTalk = this.time + 3.25
    events.emit('dialogue', name + '   /   ' + line)
    return true
  }

  private findContact(c: Context): Contact | null {
    if (!this.onFoot) return null
    const { pose, pop, progress } = this.game
    const offer = this.encounters.offer(c, progress)
    // Keep the same host in sight while the player approaches. A passing
    // walker shouldn't inherit the errand just by stepping between them.
    const previous = this.contact
    const host =
      offer && previous?.action && previous.name === offer.name
        ? this.near.find(
            (n) =>
              n.ped === previous.ped &&
              n.d2 <= 16 ** 2 &&
              available(n.ped) &&
              pop.visible(pose, n.ped.p),
          )
        : undefined
    let chosen: Contact | null = null
    let best = Infinity
    for (const n of this.near) {
      const { ped, id, d2 } = n
      if (d2 > 16 ** 2 || !available(ped)) continue
      const known = this.names.get(ped)
      const role = offer && (!host || n === host) && (!known || known === offer.name) ? offer : null
      if (!role && d2 > reach ** 2) continue
      // Keep a conversation on the same person as other pedestrians pass.
      const weight = previous?.ped === ped ? 0.55 : 1
      const score = n === host ? -1 : d2 * weight
      if (score >= best || (n !== host && !pop.visible(pose, ped.p))) continue
      best = score
      chosen = { ...n, name: role?.name ?? known ?? localName(id, c), action: role?.action }
    }
    if (chosen && !chosen.action) this.names.set(chosen.ped, chosen.name)
    // A short wave draws attention to an available errand without another marker.
    if (chosen?.action && chosen.d2 > reach ** 2 && this.time >= this.nextWave) {
      const p = chosen.ped
      if (p.state === 'walk' && p.s > 1 && p.edge.length - p.s > 1) {
        p.p = { ...p.p, yaw: angle(p.p, pose) }
        p.state = 'wave'
        p.timer = 2.4
        this.nextWave = this.time + 9
      }
    }
    return chosen
  }

  // Components assigns monotonically increasing ids. Dress new arrivals before
  // the renderer binds them, even between the slower neighborhood decisions.
  private readonly arrival = (ped: Ped, id: number) => {
    if (id <= this.lastId || !this.context) return
    this.lastId = id
    dress(ped, id, this.context)
  }

  tick(dt: number, hour: number, weather: string): void {
    this.time += dt
    const { pose, pop, events } = this.game
    const rows = pop.people.rows
    if (this.time < this.nextScan) {
      rows.forEach(this.arrival)
      return
    }
    this.nextScan = this.time + 0.25
    const c = neighborhood(pose, hour, weather, this.time)
    const rainStarted = this.context?.wet === false && c.wet
    this.context = c
    this.near.length = 0
    for (const [id, ped] of rows) {
      this.arrival(ped, id)
      const d2 = (pose.x - ped.p.x) ** 2 + (pose.z - ped.p.z) ** 2
      if (d2 < 48 ** 2) this.near.push({ ped, id, d2 })
    }
    const bark = this.reactions.step(this.near, rainStarted)
    if (bark) {
      const {
        witness: { ped, id },
        kind,
      } = bark
      const name =
        this.contact?.ped === ped ? this.contact.name : (this.names.get(ped) ?? localName(id, c))
      events.emit('dialogue', name + '   /   ' + reactionLine(kind, id, this.sequence++))
    }
    if (this.time >= this.nextTalk || !this.current) this.contact = this.findContact(c)
    const focus = this.contact
    this.routines.step(
      this.near,
      c,
      focus && (focus.action || this.time < this.nextTalk) ? focus.ped : null,
    )
  }
}
