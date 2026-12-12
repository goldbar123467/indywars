import type { Point } from '../world/graph'
import { dist } from '../world/graph'
import type { Place } from './locations'
import { names } from './locations'
import { shot } from '../story/shots'
export type Step = {
  type:
    | 'goTo'
    | 'enterVehicle'
    | 'follow'
    | 'chase'
    | 'deliver'
    | 'race'
    | 'timer'
    | 'defend'
    | 'dialogue'
    | 'cutsceneShot'
    | 'checkpoint'
    | 'failIf'
    | 'lose'
    | 'exit'
    | 'collect'
  text: string
  location?: Place
  seconds?: number
  target?: Point
  radius?: number
  scene?: string
}
export type Job = {
  id: string
  name: string
  client: string
  desc: string
  cash: number
  steps: Step[]
  kind: 'story' | 'taxi' | 'race' | 'delivery'
}
export const goTo = (location: Place, text = 'Reach ' + names[location]): Step => ({
  type: 'goTo',
  location,
  text,
})
const dialogue = (text: string): Step => ({ type: 'dialogue', text, seconds: 3.7 })
const enter: Step = { type: 'enterVehicle', text: 'Get into a vehicle' }
const exit: Step = { type: 'exit', text: 'Stop and get out' }
const checkpoint: Step = { type: 'checkpoint', text: 'Checkpoint saved' }
const failIf: Step = { type: 'failIf', text: 'Keep the vehicle intact' }
const lose: Step = { type: 'lose', text: 'Lose the patrols or visit Hoosier Detail' }
const timer = (seconds: number): Step => ({ type: 'timer', text: 'Beat the clock', seconds })
const defend = (location: Place, seconds: number, text: string): Step => ({
  type: 'defend',
  location,
  seconds,
  text,
})
const deliver = (location: Place, text = 'Deliver to ' + names[location] + ' and stop'): Step => ({
  type: 'deliver',
  location,
  text,
})
const follow = (location: Place): Step => ({
  type: 'follow',
  location,
  text: 'Follow the silver sedan to ' + names[location],
})
const chase = (location: Place, text: string): Step => ({ type: 'chase', location, text })
export const gates = (points: Point[]): Step[] =>
  points.map((target, i) => ({
    type: 'race',
    target,
    text: 'Gate ' + (i + 1) + ' / ' + points.length,
    radius: 21,
  }))
const story = (
  id: number,
  name: string,
  client: string,
  desc: string,
  cash: number,
  ...steps: Step[]
): Job => ({ id: 'story-' + id, kind: 'story', name, client, desc, cash, steps })
export function jobs(lap: Point[], circuit: Point[]): Job[] {
  const qualifier = gates(lap)
  const finish = qualifier.at(-1)
  if (finish) finish.text = 'Finish the lap and brake at the line'
  return [
    // Back Home Again
    story(
      1,
      'Home stretch',
      'Kit',
      'Pick up a gearbox and lunch on the Circle. Kit needs both in Fountain Square.',
      750,
      enter,
      deliver('circle', 'Brake at the south edge of the Circle for the gearbox'),
      checkpoint,
      deliver('garage', 'Follow the route and stop at Kit’s Garage'),
      shot(1, 'garage'),
    ),
    story(
      2,
      'A loose thread',
      'Nell',
      'Meet Nell at the fountain. Find out who sent Kit that gearbox.',
      1100,
      enter,
      deliver('steps', 'Park by the fountain in Fountain Square'),
      exit,
      shot(2, 'steps'),
      enter,
      checkpoint,
      follow('market'),
      deliver('market', 'Stop at the loading bay for the courier’s route'),
    ),
    story(
      3,
      'Paint it over',
      'Nell',
      'Intercept the parts manifest at Union Station. Bring it back to Hoosier Detail.',
      1500,
      enter,
      goTo('rail', 'Find the Market Street courier at Union Station'),
      checkpoint,
      chase('north', 'Catch up to the courier for the manifest'),
      lose,
      deliver('shop', 'Stop at Hoosier Detail with the manifest'),
      shot(3, 'shop'),
    ),
    story(
      4,
      'Brick by brick',
      'Bea',
      'Pick up a benefit poster on Mass Ave. Get it scanned before the studio closes.',
      1800,
      enter,
      deliver('mass', 'Stop at the stage door on Mass Ave'),
      shot(4, 'mass'),
      checkpoint,
      timer(240),
      deliver('canal', 'Stop at the canal studio to scan the poster'),
    ),
    story(
      5,
      'Under the lights',
      'Mags',
      'Beat the downtown clock to earn a qualifying run at the Oval.',
      2050,
      enter,
      deliver('circle', 'Stop on the Circle to register with Mags'),
      shot(5, 'circle'),
      checkpoint,
      timer(300),
      ...gates(circuit),
    ),

    // Month of May
    story(
      6,
      'Quiet hours',
      'Kit',
      'Keep watch while Kit checks the parts. Cass can trace the numbers.',
      2300,
      enter,
      deliver('garage', 'Park outside Kit’s Garage'),
      exit,
      shot(6, 'garage'),
      defend('garage', 28, 'Stay by the door while Kit copies the serials'),
      enter,
      checkpoint,
      deliver('hoops', 'Stop at the fieldhouse with the serials'),
    ),
    story(
      7,
      'Wrong side of the river',
      'Nell',
      'Cass traced the parts to a stadium lot. Follow the shipment west.',
      2600,
      enter,
      goTo('stadium', 'Find the silver sedan at Lugnut Oil Dome'),
      checkpoint,
      follow('west'),
      goTo('west', 'Read the warehouse address at the drop'),
      checkpoint,
      deliver('pit', 'Stop by the warehouse on pit lane'),
      shot(7, 'pit'),
    ),
    story(
      8,
      'Qualifying trim',
      'Mags',
      'Run one timed lap at the Oval to earn a spot on the starting grid.',
      3000,
      enter,
      goTo('speedway', 'Line up at the Oval'),
      checkpoint,
      timer(250),
      ...qualifier,
      deliver('speedway', 'Stop at the finish line for your result'),
      shot(8, 'speedway'),
    ),
    story(
      9,
      'Dead radio',
      'Bea',
      'Find the pit radio archive. Leave time for a long drive back from Eagle Creek.',
      3500,
      enter,
      deliver('ripple', 'Stop in Broad Ripple for the boathouse key'),
      checkpoint,
      deliver('lake', 'Park at Eagle Creek to meet Bea'),
      exit,
      shot(9, 'lake'),
      enter,
      checkpoint,
      deliver('bridge', 'Stop at the White River to copy the tape'),
      checkpoint,
      timer(420),
      deliver('garage', 'Stop at Kit’s Garage with the master tape'),
    ),
    story(
      10,
      'Checkered flag',
      'Dez',
      'Run the evidence to race control. Keep the car at 35% condition or better.',
      5000,
      enter,
      deliver('garage', 'Stop at the garage for the serial list'),
      checkpoint,
      failIf,
      timer(1100),
      goTo('mass', 'Collect the poster on Mass Ave'),
      goTo('circle', 'Collect the gearbox receipt on the Circle'),
      goTo('west', 'Pick up the warehouse photos on West Washington'),
      deliver('pit', 'Stop at race control with the evidence'),
      shot(10, 'pit'),
    ),

    // Checkered Flag
    story(
      11,
      'Box score',
      'Cass',
      'Six apprentices need an alibi. The halftime show might be it.',
      3900,
      enter,
      deliver('hoops', 'Stop at the fieldhouse for the shift cards'),
      shot(11, 'hoops'),
      checkpoint,
      deliver('library', 'Park at the library to copy the game footage'),
      exit,
      defend('library', 15, 'Stay close while the three camera feeds copy'),
      enter,
      checkpoint,
      deliver('shop', 'Stop at Hoosier Detail with the alibi'),
    ),
    story(
      12,
      'Undercoat',
      'Nell',
      'Find the driver who moved the silver cars and recover the original work order.',
      4200,
      enter,
      deliver('shop', 'Stop outside the paint booth to meet Nell'),
      shot(12, 'shop'),
      goTo('north', 'Find Victor’s courier on North Meridian'),
      checkpoint,
      chase('east', 'Catch the courier with the paint order'),
      lose,
      deliver('garage', 'Stop at Kit’s Garage with the signed order'),
    ),
    story(
      13,
      'Open mic',
      'Bea',
      'Get Kit to the canal studio for a live interview. File the crew’s appeal downtown.',
      4600,
      enter,
      deliver('garage', 'Stop for Kit and Victor’s check'),
      checkpoint,
      timer(360),
      deliver('canal', 'Stop at the studio before Bea goes on air'),
      shot(13, 'canal'),
      checkpoint,
      deliver('state', 'Stop at the Statehouse to file the appeal'),
    ),
    story(
      14,
      'Last offer',
      'Mags',
      'Meet Victor in the pits before the board rules on the Crossroads 500 grid.',
      5500,
      enter,
      deliver('pit', 'Stop in pit lane to hear Victor out'),
      shot(14, 'pit'),
      goTo('speedway', 'Take the starting line for the night shift'),
      checkpoint,
      timer(220),
      ...gates(lap),
    ),
    story(
      15,
      'Room for six',
      'Kit',
      'Outfit the new crew. Lunch is on you this time.',
      6000,
      enter,
      deliver('hoops', 'Stop at the fieldhouse for six tool rolls'),
      checkpoint,
      deliver('market', 'Stop on Market Street for seven tenderloins'),
      deliver('circle', 'Stop on the Circle for one more. Kit counted.'),
      deliver('garage', 'Bring the crew their lunch at Kit’s Garage'),
      shot(15, 'garage'),
    ),
    {
      id: 'taxi',
      kind: 'taxi',
      name: 'Night shift',
      client: 'Yellow Finch',
      desc: 'Collect a fare and drop them at the fieldhouse.',
      cash: 290,
      steps: [
        enter,
        deliver('rail'),
        dialogue('Passenger   /   Tip-off in three minutes. Think we can make it?'),
        timer(180),
        deliver('hoops'),
      ],
    },
    {
      id: 'delivery',
      kind: 'delivery',
      name: 'Extra crispy',
      client: 'GrubHoosier',
      desc: 'Take a hot tenderloin to the theater. Damage costs tips.',
      cash: 375,
      steps: [enter, goTo('court'), timer(145), deliver('mass')],
    },
    {
      id: 'race',
      kind: 'race',
      name: 'Six blocks out',
      client: 'Club 317',
      desc: 'Beat the downtown time trial.',
      cash: 580,
      steps: [enter, goTo('circle'), checkpoint, timer(118), ...gates(circuit)],
    },
    {
      id: 'oval',
      kind: 'race',
      name: 'Crossroads 500',
      client: 'Oval club',
      desc: 'Set your fastest lap around the Oval.',
      cash: 950,
      steps: [enter, goTo('speedway'), checkpoint, timer(220), ...gates(lap)],
    },
  ]
}
export type MissionState = {
  p: Point
  driving: boolean
  speed: number
  hp: number
  heat: number
  target: Point | null
  targetDone: boolean
}
export class Mission {
  index = 0
  checkpoint = 0
  elapsed = 0
  clock = 0
  raceTime = 0
  hold = 0
  failed = ''
  strict = false
  damage = 0
  constructor(public job: Job) {}
  get step() {
    return this.job.steps[this.index]
  }
  get done() {
    return this.index >= this.job.steps.length
  }
  next() {
    const previous = this.step
    this.index++
    this.elapsed = this.hold = 0
    // Don't charge the player for parking after the finish gate or watching a handoff.
    const current = this.step
    if ((previous?.type === 'race' && current?.type !== 'race') || current?.type === 'cutsceneShot')
      this.clock = 0
  }
  tick(dt: number, s: MissionState) {
    const step = this.step
    if (this.failed || !step) return
    this.elapsed += dt
    if (this.clock > 0) {
      this.clock -= dt
      this.raceTime += dt
      if (this.clock <= 0) {
        this.failed = 'Time ran out'
        return
      }
    }
    if (s.hp <= 0) {
      this.failed = 'Vehicle disabled'
      return
    }
    if (this.strict && s.hp < 35) {
      this.failed = 'Vehicle condition fell below 35%'
      return
    }
    const d = s.target ? dist(s.p, s.target) : Infinity
    let pass = false
    switch (step.type) {
      case 'dialogue':
      case 'cutsceneShot':
        pass = this.elapsed >= (step.seconds || 2)
        break
      case 'checkpoint':
        this.checkpoint = this.index + 1
        pass = true
        break
      case 'timer':
        this.clock = step.seconds || 60
        this.raceTime = 0
        pass = true
        break
      case 'failIf':
        this.strict = true
        pass = true
        break
      case 'enterVehicle':
        pass = s.driving
        break
      case 'exit':
        pass = !s.driving
        break
      case 'lose':
        pass = s.heat === 0
        break
      case 'defend':
        if (d < 26) this.hold += dt
        pass = this.hold >= (step.seconds || 10)
        break
      case 'chase':
      case 'follow':
        if (this.elapsed > 12 && d > 180)
          this.failed = step.type === 'chase' ? 'You lost the courier' : 'You lost the silver sedan'
        pass = s.driving && (step.type === 'chase' ? d < 13 && this.elapsed > 1 : s.targetDone && d < 60)
        break
      case 'deliver':
        pass = s.driving && d < 23 && Math.abs(s.speed) < 3
        break
      case 'race':
        pass = s.driving && d < (step.radius || 18)
        break
      default:
        pass = d < (step.radius || 19)
    }
    if (pass) this.next()
  }
  retry() {
    this.index = this.checkpoint
    this.elapsed = this.hold = this.clock = this.raceTime = 0
    this.failed = ''
    this.strict = false
  }
}
