import type { Progress } from '../core/save'
import type { Game } from '../gameplay/game'
import { district, names } from '../gameplay/locations'
import tuning from '../gameplay/vehicles.json'

const neighborhood: Record<string, string> = {
  'Mile Square': 'Circle merchants vote to call a full lap “looking for parking.”',
  [names.steps]: 'Fountain Square twins split a tenderloin. Both take home leftovers.',
  [names.mass]: 'Mass Ave stagehands win an ovation for a ten-second set change.',
  [names.canal]: 'Canal cleanup crew finds a wedding ring. The groom is still here.',
  [names.stadium]: 'Dome grounds crew paints a perfect midfield line on the first try.',
  [names.speedway]: 'Speedway kids clock the ice cream truck. Fastest stop yet.',
  [names.ripple]: 'Broad Ripple band sells out its first show at Half Past Laundry.',
  [names.monon]: 'Trail regulars knit a scarf for the Monon mile marker.',
  [names.lake]: 'Eagle Creek anglers reel in a folding chair. Still folds.',
  [names.ramp]: 'Inner loop crews name a pothole after its third birthday.',
  [names.belt]: 'Beltway corn maze gets a passing lane by popular demand.',
}

const forecast: Record<string, string> = {
  fog: 'Fog swallows the top of SalesFarce Tower. Rent stays high.',
  rain: 'Rain sends the Market Street string quartet under one awning.',
  snow: 'First tracks in the snow at Eagle Creek belong to a raccoon.',
  thunderstorm: 'Thunder halts the outdoor show on Mass Ave. Lobby set under way.',
  overcast: 'Gray skies give the canal painters a day to work on reflections.',
}

const headlines: Record<string, string> = {
  'story-1': 'Dez Calloway is back on the tools at Kit’s Garage.',
  'story-2': 'Fountain Square spotters count six identical silver sedans.',
  'story-3': 'Nell asks parts buyers to keep the paperwork, even after a respray.',
  'story-4': 'A tiny trombone links a theater poster to suspect invoices.',
  'story-5': 'Calloway clears the downtown gates. Mags has the splits.',
  'story-6': 'Cass gets a list of serial numbers from Kit’s Garage.',
  'story-7': 'Silver paint hides old team colors at a Speedway warehouse.',
  'story-8': 'Fans question the timing sheet after Calloway’s qualifying run.',
  'story-9': 'Bea recovers a pit radio tape from a tackle box at Eagle Creek.',
  'story-10': 'Race control clears Calloway and suspends Chief Steward Pike.',
  'story-11': 'Halftime footage gives all six apprentices an alibi.',
  'story-12': 'A driver from the silver sedan fleet agrees to speak on WRPL.',
  'story-13': 'Kit returns Victor’s check. WRPL listeners call in with repair jobs.',
  'story-14': 'Board clears all six apprentices. Calloway rejoins the grid.',
  'story-15': 'Kit’s Garage hires all six apprentices and books through August.',
}

function snapshot(p: Progress) {
  const { races, bestLap, deliveries, fares, escapes } = p.stats
  return {
    // Game appends a job ID only on its first completion. Replays leave this unchanged.
    story: p.done.findLast((id) => id.startsWith('story-')),
    gold: p.gold.length,
    jumps: p.jumps.length,
    races,
    bestLap,
    deliveries,
    fares,
    escapes,
  }
}

type Snapshot = ReturnType<typeof snapshot>

function report(a: Snapshot, b: Snapshot) {
  if (b.story && b.story !== a.story && headlines[b.story]) return headlines[b.story]
  if (b.gold === 50 && a.gold < 50) return 'All 50 golden barrels found. City declares the hunt over.'
  if (b.gold > a.gold) return `Golden barrel count hits ${b.gold}. Public works denies hiding them.`
  if (b.jumps > a.jumps) return 'A stunt jump lands in the local highlight reel.'
  if (b.bestLap && b.bestLap !== a.bestLap)
    return `Calloway sets a personal best at the Oval. ${b.bestLap.toFixed(2)} seconds.`
  if (b.races > a.races) return 'Local racing clubs post fresh times from Calloway.'
  if (b.fares > a.fares) return 'Yellow Finch gets a five-star review from a fieldhouse regular.'
  if (b.deliveries > a.deliveries) return 'GrubHoosier gets a curtain call from a hungry theater crew.'
  if (b.escapes > a.escapes) return 'CCPD calls off a search. Traffic gets moving again.'
}

/** Simulation time only. Read progress on load, then publish changes between jobs. */
export class News {
  private previous?: Snapshot
  private readonly printed = new Set<string>()
  private listening = false
  private favorListing = true
  private wait = 32
  private ambientWait = 0

  constructor(private readonly game: Game) {}

  reset() {
    this.previous = undefined
    this.printed.clear()
    this.favorListing = true
    this.wait = 32
    this.ambientWait = 0
  }

  tick(dt: number, hour: number, weather: string, busy: boolean, listing?: () => string | undefined) {
    const game = this.game
    // Game owns the bus across resets. Subscribe once after its fields exist.
    if (!this.listening) {
      game.events.on('message', () => {
        this.wait = Math.max(this.wait, 8)
      })
      this.listening = true
    }
    this.previous ??= snapshot(game.progress)
    this.wait -= dt
    this.ambientWait -= dt
    if (
      game.mission ||
      game.heat.level ||
      game.banner ||
      game.transition ||
      game.wreck ||
      game.sinking
    ) {
      this.wait = Math.max(this.wait, 8)
      return
    }
    if (busy || this.wait > 0) return

    const current = snapshot(game.progress)
    let text: string | undefined = report(this.previous, current)
    this.previous = current
    if (!text || this.printed.has(text)) {
      this.wait = 2
      if (this.ambientWait > 0) return
      const notice = listing?.()
      const available = notice && !this.printed.has(notice) ? notice : undefined
      text = this.favorListing && available ? available : (this.localNews(hour, weather) ?? available)
      if (text) this.favorListing = text !== available
    }
    if (!text) return
    this.printed.add(text)
    this.wait = 55
    this.ambientWait = 120
    game.events.emit('message', 'CITY DESK  /  ' + text)
  }

  private localNews(hour: number, weather: string) {
    const game = this.game
    const local = district(game.pose)
    const { model, hp } = game.car
    const vehicle =
      game.driving && hp < 35 && model !== 'ccpd' && model !== 'bus'
        ? `Battered ${tuning[model].name} spotted near ${local}. Nell offers a quote.`
        : undefined
    const late =
      hour >= 23 || hour < 5
        ? 'Night shift at the Greasy Noodle votes to keep breakfast on till dawn.'
        : undefined
    return [forecast[weather], vehicle, neighborhood[local], late].find((s) => s && !this.printed.has(s))
  }
}
