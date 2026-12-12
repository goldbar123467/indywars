import type { Progress } from '../core/save'
import type { Place } from '../gameplay/locations'

export type Opportunity = {
  id: string
  title: string
  from: Place
  to: Place
  reward: number
  contact: string
  offer: string
  thanks: string
  story?: number
  weather?: 'wet' | 'dry'
}

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
type Listing = Opportunity & {
  hours: [number, number]
  weekday?: (typeof week)[number]
}

// Two everyday pickups in the Mile Square on each shift. Hours govern acceptance only.
const listings: Listing[] = [
  {
    id: 'pie',
    title: 'First slice',
    hours: [5, 11],
    from: 'circle',
    to: 'rail',
    reward: 110,
    contact: 'Dot',
    offer: 'Sugar cream pies. Lap belts, please.',
    thanks: 'First train gets the flaky ones.',
  },
  {
    id: 'tuba',
    title: 'Low brass',
    hours: [5, 11],
    from: 'library',
    to: 'stadium',
    reward: 170,
    contact: 'Cass',
    offer: 'We got a band and one missing tuba.',
    thanks: 'Hear that? So can the upper deck.',
  },
  {
    id: 'pickle',
    title: 'Side order',
    hours: [11, 17],
    from: 'court',
    to: 'hoops',
    reward: 95,
    contact: 'Dot',
    offer: 'Pork Authority forgot six pounds of pickles.',
    thanks: 'That covers one tenderloin.',
  },
  {
    id: 'proof',
    title: 'Fine print',
    hours: [11, 17],
    from: 'market',
    to: 'mass',
    reward: 145,
    contact: 'Bea',
    offer: 'New playbills. We misspelled the lead.',
    thanks: 'She can finally show her folks.',
  },
  {
    id: 'shirt',
    title: 'Away colors',
    hours: [17, 23],
    from: 'circle',
    to: 'stadium',
    reward: 145,
    contact: 'Cass',
    offer: 'Two teams, all blue. Bring these yellows.',
    thanks: 'Now we can blame the refs fairly.',
  },
  {
    id: 'reel',
    title: 'Final reel',
    hours: [17, 23],
    from: 'tower',
    to: 'steps',
    reward: 210,
    contact: 'June',
    offer: 'The projector ate the ending. Take mine.',
    thanks: 'She catches the bus! People stood up.',
  },
  {
    id: 'soup',
    title: 'Night window',
    hours: [23, 5],
    from: 'court',
    to: 'hospital',
    reward: 135,
    contact: 'Dot',
    offer: 'Six hot bowls for the night crew.',
    thanks: 'Six clean bowls headed back tomorrow.',
  },
  {
    id: 'vinyl',
    title: 'Side B',
    hours: [23, 5],
    from: 'circle',
    to: 'mass',
    reward: 170,
    contact: 'Loop',
    offer: 'My closer is in the red sleeve.',
    thanks: 'That little crackle? My dad’s copy.',
  },

  // Each neighborhood gets a weekly standing date.
  {
    id: 'duckpins',
    title: 'League night',
    weekday: 'Monday',
    hours: [12, 22],
    from: 'steps',
    to: 'rail',
    reward: 205,
    contact: 'June',
    offer: 'Lost duckpin trophy. Winners leave today.',
    thanks: 'They gave it a window seat.',
  },
  {
    id: 'paddle',
    title: 'Paddle club',
    weekday: 'Tuesday',
    hours: [6, 19],
    from: 'canal',
    to: 'bridge',
    reward: 135,
    contact: 'Lou',
    offer: 'Spare oars. Our rookies are drifting.',
    thanks: 'All accounted for. Even the oars.',
  },
  {
    id: 'chalk',
    title: 'Half court',
    weekday: 'Wednesday',
    hours: [10, 21],
    from: 'hoops',
    to: 'east',
    reward: 145,
    contact: 'Cass',
    offer: 'Street league needs a bucket of chalk.',
    thanks: 'Kids drew the arc a little closer.',
  },
  {
    id: 'demo',
    title: 'Demo night',
    weekday: 'Thursday',
    hours: [13, 23],
    from: 'mass',
    to: 'ripple',
    reward: 520,
    contact: 'Bea',
    offer: 'Local demos. Keep the rubber band on.',
    thanks: 'Track four. That’s our new opener.',
  },
  {
    id: 'flags',
    title: 'Friday practice',
    weekday: 'Friday',
    hours: [6, 20],
    from: 'speedway',
    to: 'west',
    reward: 375,
    contact: 'Mags',
    offer: 'Junior flag crew needs a practice set.',
    thanks: 'Eight kids waving green. Good sign.',
  },
  {
    id: 'birders',
    title: 'Dawn chorus',
    weekday: 'Saturday',
    hours: [4, 14],
    from: 'lake',
    to: 'library',
    reward: 640,
    contact: 'Sonny',
    offer: 'The bird club taped a rare call for us.',
    thanks: 'Turns out it was Lou’s van in reverse.',
  },
  {
    id: 'bike',
    title: 'Wheel swap',
    weekday: 'Sunday',
    hours: [7, 19],
    from: 'monon',
    to: 'north',
    reward: 495,
    contact: 'Lou',
    offer: 'Trade these bent rims for a kids’ tandem.',
    thanks: 'Twins took off in matching helmets.',
  },

  // Encounters checks weather and story at pickup, including changes mid-shift.
  {
    id: 'covers',
    title: 'Keys under cover',
    hours: [8, 23],
    weather: 'wet',
    from: 'state',
    to: 'canal',
    reward: 145,
    contact: 'Bea',
    offer: 'Get these covers over the street pianos.',
    thanks: 'Dry keys. Very damp pianist.',
  },
  {
    id: 'socks',
    title: 'Dry pair',
    hours: [23, 8],
    weather: 'wet',
    from: 'rail',
    to: 'north',
    reward: 185,
    contact: 'Loop',
    offer: 'Spare socks for the overnight road crew.',
    thanks: 'A dozen happy feet. Six tired faces.',
  },
  {
    id: 'mural',
    title: 'Brick by brush',
    hours: [7, 19],
    weather: 'dry',
    from: 'east',
    to: 'mass',
    reward: 145,
    contact: 'June',
    offer: 'Need one more can of barrel orange.',
    thanks: 'First roadwork mural on the block.',
  },
  {
    id: 'lift',
    title: 'Shop swap',
    hours: [7, 20],
    story: 1,
    from: 'viaduct',
    to: 'shop',
    reward: 160,
    contact: 'Kit',
    offer: 'Return the lift pads we borrowed.',
    thanks: 'Nell says we can borrow them again.',
  },
  {
    id: 'stencil',
    title: 'Ghost letters',
    hours: [9, 21],
    story: 3,
    from: 'south',
    to: 'steps',
    reward: 195,
    contact: 'Nell',
    offer: 'Old sign stencils. Theater wants them.',
    thanks: 'That’s my granddad’s lettering up there.',
  },
  {
    id: 'pitclock',
    title: 'Split seconds',
    hours: [5, 18],
    story: 8,
    from: 'west',
    to: 'speedway',
    reward: 380,
    contact: 'Mags',
    offer: 'Take my old stopwatch in for a tuneup.',
    thanks: 'It ran fast. You still beat it.',
  },
  {
    id: 'supper',
    title: 'Table for six',
    hours: [16, 23],
    story: 10,
    from: 'north',
    to: 'hoops',
    reward: 175,
    contact: 'Cass',
    offer: 'Six apprentices. Six dinners on me.',
    thanks: 'Nobody ate alone tonight, Dez.',
  },
  {
    id: 'stools',
    title: 'Second shift',
    hours: [14, 2],
    story: 15,
    from: 'bridge',
    to: 'steps',
    reward: 265,
    contact: 'Kit',
    offer: 'Three shop stools for the night shift.',
    thanks: 'All three squeak. You’re up, cousin.',
  },
]

// An accepted order can outlive its pickup window. Recover only its authored
// terms, never a price or arbitrary waypoint from storage.
export function savedOrder(id?: string) {
  return listings.find((job) => job.id === id)
}

export class Calendar {
  day = 0
  hour = 0
  offers: readonly Opportunity[] = []
  private lastHour = -1
  private progress?: Progress & { calendarDay?: number }

  constructor(progress?: Progress) {
    this.reset(progress)
  }

  get weekday() {
    return week[this.day % week.length]
  }

  reset(progress?: Progress) {
    // Snapshot already carries the exact hour. Only estimate the day for older
    // slots that predate the calendar. New runs start Monday at 16:24.
    this.progress = progress
    const saved = this.progress?.calendarDay
    const elapsed = progress?.stats.playSeconds ?? 0
    this.day =
      saved !== undefined && Number.isSafeInteger(saved) && saved >= 0
        ? saved
        : Math.floor((16.4 + (Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0) / 60) / 24)
    if (this.progress) this.progress.calendarDay = this.day
    this.hour = 0
    this.lastHour = -1
    this.offers = []
  }

  tick(dt: number, hour: number) {
    // The game clock already advances at one simulated hour per real minute.
    const time = Number.isFinite(hour) ? hour : this.hour + dt / 60
    this.hour = time >= 0 && time < 24 ? time : ((time % 24) + 24) % 24
    const h = Math.floor(this.hour)
    if (h === this.lastHour) return
    if (this.lastHour - h > 12) {
      this.day++
      if (this.progress) this.progress.calendarDay = this.day
    }
    this.lastHour = h
    const today = this.weekday
    this.offers = listings.filter(({ hours: [start, end], weekday }) => {
      if (weekday && weekday !== today) return false
      return start < end ? h >= start && h < end : h >= start || h < end
    })
  }
}
