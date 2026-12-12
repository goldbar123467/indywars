import { wrap } from '../gameplay/drive'
import { at } from '../gameplay/locations'
import { along, angle, dist, rng } from '../world/graph'
import { available, type Context, type Neighbor, type Ped } from './types'

type Motion = 'idle' | 'talk' | 'phone' | 'dance' | 'wave'
type Beat = readonly [seconds: number, lead: Motion, partner: Motion]
type Routine = readonly Beat[]

// The first column of gestures also works for a pedestrian on their own.
const flagRide: Routine = [
  [1.8, 'phone', 'idle'],
  [1.4, 'wave', 'phone'],
]
const trailGreeting: Routine = [
  [1.2, 'wave', 'wave'],
  [1.1, 'idle', 'talk'],
]
const streetDance: Routine = [
  [2.7, 'dance', 'wave'],
  [3.1, 'dance', 'dance'],
  [1, 'wave', 'wave'],
]
const supporters: Routine = [
  [1.5, 'wave', 'talk'],
  [2.1, 'dance', 'wave'],
  [1.2, 'wave', 'dance'],
]
const directions: Routine = [
  [1.9, 'phone', 'talk'],
  [1.6, 'talk', 'idle'],
  [1, 'wave', 'wave'],
]
const catchUp: Routine = [
  [1, 'wave', 'idle'],
  [2, 'talk', 'idle'],
  [2.2, 'idle', 'talk'],
  [1, 'wave', 'wave'],
]
const sightsee: Routine = [
  [1.4, 'idle', 'idle'],
  [2, 'phone', 'idle'],
]

function routine(c: Context, pair: boolean, roll: number): Routine {
  const { district, hour, place } = c
  if (c.wet || place === 'rail') return flagRide
  const nightlife = district === 'mass' || district === 'steps' || district === 'ripple'
  const racing = district === 'speedway' && hour >= 9 && hour < 18
  const game = (place === 'hoops' || place === 'stadium') && hour >= 15 && hour < 23
  if (nightlife && (hour >= 18 || hour < 2) && roll < 0.72) return streetDance
  if ((racing || game) && roll < 0.65) return supporters
  if (!c.night && (district === 'canal' || district === 'lake' || district === 'monon'))
    return pair || hour < 10 ? trailGreeting : sightsee
  if (pair) return roll < 0.35 ? directions : catchUp
  return c.night || roll < 0.3 ? flagRide : sightsee
}

// Only stop walkers who have reached the sidewalk. After a turn their position
// can lag behind the new edge, even after the crosswalk timer has finished.
function settled(p: Ped) {
  return (
    p.state === 'walk' &&
    available(p) &&
    p.s > 1.5 &&
    p.edge.length - p.s > 1.5 &&
    dist(p.p, along(p.edge, p.s, 0, p.side)) < 0.85
  )
}

function pickWalkers(candidates: Neighbor[]): [Ped, Ped?] {
  candidates.sort((a, b) => a.d2 - b.d2)
  const limit = Math.min(12, candidates.length)
  for (let i = 0; i < limit; i++) {
    const a = candidates[i].ped
    for (let j = i + 1; j < limit; j++) {
      const b = candidates[j].ped
      const same = a.edge === b.edge && a.side === b.side
      const opposite = a.edge.a === b.edge.b && a.edge.b === b.edge.a && a.side === -b.side
      if (!same && !opposite) continue
      const gap = dist(a.p, b.p)
      if (gap >= 1.25 && gap <= 3.2) return [a, b]
    }
  }
  return [candidates[0].ped]
}

type Part = { ped: Ped; facing: number; motion: Motion }
type Encounter = { parts: Part[]; beats: Routine; index: number; until: number }

function cue(scene: Encounter, time: number) {
  const [duration, lead, partner] = scene.beats[scene.index]
  scene.until = time + duration
  scene.parts.forEach((part, i) => {
    part.ped.state = part.motion = i ? partner : lead
    // Leave a fraction of a second for the next crowd update. If updates
    // stop, Population can still resume the walker on its own.
    part.ped.timer = duration + 0.6
  })
}

function turn({ ped, facing }: Part) {
  const delta = wrap(facing - ped.p.yaw)
  ped.p = { ...ped.p, yaw: ped.p.yaw + Math.max(-0.85, Math.min(0.85, delta)) }
}

export class Routines {
  private scene: Encounter | null = null
  private next = 0
  private cooldown = new WeakMap<Ped, number>()
  private random = rng(317500)

  reset() {
    this.scene = null
    this.next = 0
    this.cooldown = new WeakMap()
    this.random = rng(317500)
  }

  step(near: readonly Neighbor[], c: Context, protectedPed: Ped | null) {
    const { time, hour } = c
    // Commuters and people caught in the rain take fewer unscheduled breaks.
    const rush = c.district === 'circle' && ((hour >= 7 && hour < 9) || (hour >= 16 && hour < 18))
    if (c.wet || rush) {
      for (const { ped, id } of near) {
        if (id % 3 && ped !== protectedPed && ped.timer < 0.36 && settled(ped))
          ped.timer = 3 + ped.offset * 3
      }
    }

    const scene = this.scene
    if (scene) {
      const owns = ({ ped, motion }: Part) =>
        ped !== protectedPed && available(ped) && ped.state === motion && ped.timer > 0
      const interrupted = scene.parts.some(
        (part) => !owns(part) || !near.some((n) => n.ped === part.ped),
      )
      if (interrupted || (time >= scene.until && scene.index + 1 === scene.beats.length)) {
        for (const part of scene.parts) {
          if (!owns(part)) continue
          part.ped.state = 'walk'
          part.ped.timer = 4 + 3 * part.ped.offset
        }
        this.scene = null
        this.next = time + (c.wet || rush ? 5 : 1) + this.random() * 2
      } else {
        if (time >= scene.until) {
          scene.index++
          cue(scene, time)
        }
        scene.parts.forEach(turn)
      }
      return
    }
    if (time < this.next) return
    this.next = time + 0.5
    const candidates = near.filter(
      ({ ped, d2 }) =>
        d2 < 34 ** 2 && ped !== protectedPed && (this.cooldown.get(ped) ?? 0) <= time && settled(ped),
    )
    if (!candidates.length) return
    const [lead, partner] = pickWalkers(candidates)
    const beats = routine(c, !!partner, this.random())
    const facing = partner
      ? angle(lead.p, partner.p)
      : beats === flagRide
        ? lead.edge.yaw + (lead.side * Math.PI) / 2
        : angle(lead.p, at(c.place))
    const parts: Part[] = [{ ped: lead, facing, motion: 'idle' }]
    if (partner) parts.push({ ped: partner, facing: facing + Math.PI, motion: 'idle' })
    for (const part of parts) this.cooldown.set(part.ped, time + 24 + this.random() * 12)
    this.scene = { parts, beats, index: 0, until: time }
    cue(this.scene, time)
    parts.forEach(turn)
  }
}
