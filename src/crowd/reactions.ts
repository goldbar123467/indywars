import type { Game } from '../gameplay/game'
import type { Reaction } from './locals'
import { available, type Neighbor } from './types'

// Impacts and horn presses can be shorter than the crowd decision interval.
// Keep the most important cue until the next scan, never a backlog of speech.
export class Reactions {
  private cue: Reaction | null = null
  private siren = false
  private quietUntil = 0

  constructor(private readonly game: Game) {
    game.events.on('impact', () => {
      this.cue = 'crash'
    })
    game.events.on('sound', (sound) => {
      if (sound === 'horn' && !this.cue) this.cue = 'horn'
    })
    game.events.on('dialogue', () => {
      this.quietUntil = Math.max(this.quietUntil, game.pop.time + 7)
    })
  }

  reset() {
    this.cue = null
    this.siren = false
  }

  step(near: readonly Neighbor[], rainStarted: boolean) {
    const { car, driving, mission, pop, pose, banner } = this.game
    const siren = pop.siren > 0.68
    const cue = this.cue ?? (siren && !this.siren ? 'siren' : rainStarted ? 'rain' : null)
    this.cue = null
    this.siren = siren
    const audible = !mission && !banner && !this.game.universe?.line && pop.time >= this.quietUntil
    const speed = Math.abs(car.speed)
    const reach = driving && speed > 7 && car.elevation < 1 ? Math.min(14, 1.5 + speed * 0.42) : 0
    if (!audible && !reach) return
    const sin = Math.sin(pose.yaw),
      cos = Math.cos(pose.yaw)
    let witness: Neighbor | null = null
    let kind: Reaction | null = null
    for (const n of near) {
      const { ped, d2 } = n
      if (d2 > 16 ** 2) continue
      const alarmed = ped.state === 'flee' || ped.state === 'cower'
      if (!alarmed && !available(ped)) continue
      let reaction: Reaction | null = cue
      if (reaction === 'rain' && (alarmed || d2 > 8 ** 2)) reaction = null
      if (reaction === 'horn' && d2 > 12 ** 2) reaction = null
      if (alarmed) reaction ??= 'flee'

      // Use signed travel direction so backing up also startles pedestrians.
      // People on the opposite sidewalk or behind a wall remain undisturbed.
      if (!alarmed && d2 < reach * reach) {
        const dx = ped.p.x - pose.x,
          dz = ped.p.z - pose.z
        const ahead = -(dx * sin + dz * cos) * Math.sign(car.speed)
        if (ahead > 0 && Math.abs(dx * cos - dz * sin) < 2.85 && pop.visible(pose, ped.p)) {
          ped.state = 'flee'
          ped.timer = 2.5 + ped.offset
          reaction = 'nearMiss'
        }
      }
      if (!audible || !reaction || (witness && d2 >= witness.d2)) continue
      if (!pop.visible(pose, ped.p)) continue
      witness = n
      kind = reaction
    }
    if (!witness || !kind) return
    this.quietUntil = pop.time + 19 + 6 * witness.ped.offset
    return { witness, kind }
  }
}
