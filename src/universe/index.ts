import type { Game } from '../gameplay/game'
import { Calendar } from './calendar'
import { Encounters } from './encounters'
import { News } from './news'
import { Radio } from './radio'
import { stations } from './stations'

/** Free-roam simulation. The host supplies the world clock and owns HUD, input and audio. */
export class Universe {
  readonly calendar: Calendar
  private readonly encounters: Encounters
  private readonly news: News
  private readonly radio: Radio
  private readonly listing = () => this.encounters.tip
  private dialogueTime = 0

  constructor(private readonly game: Game) {
    this.calendar = new Calendar(game.progress)
    this.encounters = new Encounters(game)
    this.news = new News(game)
    this.radio = new Radio(game)
    game.events.on('dialogue', () => {
      this.dialogueTime = 4
    })
  }

  get nextStation(): number {
    return (this.game.progress.radio + 1) % (stations.length + 1)
  }

  get line(): { id: string; text: string; speaker: string } | null {
    return this.game.mission ? null : this.radio.line
  }

  get lineElapsed(): number {
    return this.radio.lineElapsed
  }

  get prompt(): string {
    return this.encounters.prompt
  }

  interact(): boolean {
    return this.encounters.interact()
  }

  reset(): void {
    this.dialogueTime = 0
    this.calendar.reset(this.game.progress)
    this.encounters.reset()
    this.news.reset()
    this.radio.reset()
  }

  tick(dt: number, hour: number, weather: string): void {
    this.calendar.tick(dt, hour)
    this.encounters.tick(dt, this.calendar, weather)
    this.dialogueTime = Math.max(0, this.dialogueTime - dt)
    const talking = this.dialogueTime > 0
    this.radio.tick(dt, hour, weather, talking)
    this.news.tick(dt, hour, weather, talking || this.encounters.active || !!this.line, this.listing)
  }
}
