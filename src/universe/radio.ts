import type { Progress } from '../core/save'
import type { Game } from '../gameplay/game'
import { at } from '../gameplay/locations'
import { dist } from '../world/graph'
import broadcasts from './broadcasts.json'
import { stations } from './stations'
import turns from './turns.json'

type Broadcast = (typeof broadcasts)[number]
const clipMs: Record<string, number> = turns
type StationLog = {
  part: number
  podcasts?: boolean
  heard: Record<string, number>
  lastReport: number
}
type Listener = Progress & { airwaves?: Record<number, StationLog> }

// Preserve each host's setup and punch line when tuning away. Local reports can
// take a break between installments without advancing the regular program.
const programs = stations.map((_, index) => {
  const rows = broadcasts
    .filter((line) => line.station === index + 1)
    .map((line) => {
      if (!line.program) return line
      // Use the casting profile only for synthesis. Captions identify the on-air role.
      const speaker =
        line.speaker === 'passenger'
          ? line.station === 7
            ? 'Ray'
            : 'Caller'
          : line.speaker === 'narrator'
            ? line.station === 7
              ? 'Fran'
              : 'June'
            : line.speaker
      return { ...line, speaker: line.program + ' · ' + speaker }
    })
  const intro = rows.find((line) => line.cue === 'intro')
  const talk = rows.filter((line) => line.cue === 'talk')
  const show = rows.filter((line) => line.cue === 'show')
  const ads = rows.filter((line) => line.cue === 'ad')
  return {
    schedule: intro ? [intro, ...talk, show[0], show[1], ads[0], show[2], show[3], ads[1]] : talk,
    reports: rows.filter((line) => !['intro', 'show', 'ad', 'talk'].includes(line.cue)),
    inserted: intro ? talk.length : 0,
  }
})

// A new count unlocks another mention. Story corrections run once per save.
// Location and weather spots remain eligible on later visits.
function relevant(line: Broadcast, game: Game, hour: number, weather: string, heard?: number) {
  const { done, stats, jumps, gold } = game.progress
  switch (line.cue) {
    case 'finale':
      return !heard && done.includes('story-10')
    case 'garage':
      return !heard && done.includes('story-1')
    case 'races':
      return stats.races > (heard ?? 0)
    case 'jumps':
      return jumps.length > (heard ?? 0)
    case 'delivery':
      return stats.deliveries > (heard ?? 0)
    case 'gold':
      return gold.length > (heard ?? 0)
  }
  if (heard !== undefined && stats.playSeconds - heard < 360) return false
  switch (line.cue) {
    case 'ripple':
      return dist(game.pose, at('ripple')) < 850
    case 'speedway':
      return dist(game.pose, at('speedway')) < 1100
    case 'hoops':
      return dist(game.pose, at('hoops')) < 350
    case 'taxi':
    case 'pickup':
    case 'racer':
      return game.car.model === line.cue
    case 'rain':
      return weather === 'rain' || weather === 'thunderstorm'
    case 'night':
      return hour < 5 || hour >= 21
    case 'morning':
      return hour >= 5 && hour < 10
    default:
      return false
  }
}

function mark(line: Broadcast, p: Progress) {
  switch (line.cue) {
    case 'finale':
    case 'garage':
      return 1
    case 'races':
      return p.stats.races
    case 'jumps':
      return p.jumps.length
    case 'delivery':
      return p.stats.deliveries
    case 'gold':
      return p.gold.length
    default:
      return p.stats.playSeconds
  }
}

/** Schedules captions and voice IDs only. The main mixer owns audio playback. */
export class Radio {
  line: Broadcast | null = null
  private tuned = 0
  private remaining = 0
  private duration = 0

  constructor(private readonly game: Game) {}

  get lineElapsed() {
    return this.line ? this.duration - this.remaining : 0
  }

  reset() {
    this.tuned = 0
    this.line = null
    this.remaining = 0
  }

  tick(dt: number, hour: number, weather: string, talking: boolean) {
    const game = this.game
    const p: Listener = game.progress
    const choice = p.radio
    const station = programs[choice - 1]
    if (
      !station ||
      !game.driving ||
      game.transition ||
      game.mission ||
      game.wreck ||
      game.sinking ||
      game.banner
    ) {
      this.reset()
      return
    }
    if (choice !== this.tuned) {
      this.tuned = choice
      this.line = null
      this.remaining = 1.25
    }
    this.remaining -= dt
    if (this.remaining > 0 || (talking && !this.line)) return

    const logs: Record<number, StationLog> = (p.airwaves ??= {})
    const log: StationLog = (logs[choice] ??= { part: 0, heard: {}, lastReport: -90 })
    const now = p.stats.playSeconds
    // The five original station logs count the seven old slots starting at the ID.
    if (!log.podcasts) {
      if (log.part > 0) log.part += station.inserted
      log.podcasts = true
    }
    if (!station.schedule[log.part]) log.part = 0
    if (this.line) {
      // Commit on completion. A station change, exit or story interruption
      // leaves a half-heard installment available next time.
      if (this.line === station.schedule[log.part]) {
        log.part = (log.part + 1) % station.schedule.length
      } else {
        log.heard[this.line.id] = mark(this.line, p)
        log.lastReport = now
      }
      if (this.line.cue === 'talk') {
        const next = station.schedule[log.part]
        this.remaining = next.program === this.line.program ? 0 : next.program ? 6 : 30
      } else {
        this.remaining = this.line.cue === 'intro' ? 9 : this.line.cue === 'ad' ? 35 : 18
      }
      this.line = null
      return
    }

    const regular = station.schedule[log.part]
    const report =
      log.part > 0 && regular.cue !== 'talk' && now - log.lastReport >= 90
        ? station.reports.find((row) => relevant(row, game, hour, weather, log.heard[row.id]))
        : undefined
    this.line = report ?? regular
    // Recorded turns need a shorter gap than standalone announcements.
    const ms = clipMs[this.line.id]
    this.duration = ms
      ? ms / 1000 + 0.36
      : Math.max(2.5, 0.9 + this.line.text.split(/\s+/).length * 0.435)
    this.remaining = this.duration
  }
}
