import type { Progress as SaveProgress } from '../core/save'
import { names, type Place } from '../gameplay/locations'
import type { Context } from './types'

// Each participating landmark has one role. Timestamp both ends so a parcel
// survives a slot reload without adding anything to the story unlock list.
type Progress = SaveProgress & { crowdFavors?: Partial<Record<Place, number>> }
type Offer = { name: string; action: string }
type Reply = { name: string; line: string; message: string; destination?: Place; completed?: Place }
type Contact = Offer & { line: string }
type Errand = {
  pickup: Contact & { place: Place }
  handoff: Contact & { place: Place }
  tip: number
}

const errands: Errand[] = [
  {
    pickup: { place: 'court', name: 'Pia', action: 'Return pie tin',
      line: 'Take this tin to Inez on Market Street. She wants the dents back, too.' },
    handoff: { place: 'market', name: 'Inez', action: 'Hand over tin',
      line: 'See that little star? Dad punched it in so we’d always get ours back.' },
    tip: 24,
  },
  {
    pickup: { place: 'circle', name: 'Len', action: 'Carry film reel',
      line: 'Dad filmed the Circle in ’62. June at the library can play this thing.' },
    handoff: { place: 'library', name: 'June', action: 'Deliver reel',
      line: 'That’s Mom on the box! She rode the bus twice to get in the shot.' },
    tip: 36,
  },
  {
    pickup: { place: 'rail', name: 'Dara', action: 'Take band bag',
      line: 'Reed left his trumpet mouthpiece on the train. Get it to the Dome?' },
    handoff: { place: 'stadium', name: 'Reed', action: 'Return band bag',
      line: 'You saved my solo. My backup plan was a very loud whistle.' },
    tip: 32,
  },
  {
    pickup: { place: 'garage', name: 'Otis', action: 'Carry drive belt',
      line: 'Fern needs this belt in Fountain Square. Last duckpin lane’s down.' },
    handoff: { place: 'steps', name: 'Fern', action: 'Deliver belt',
      line: 'Kit cut it to size! My knees are done setting pins by hand.' },
    tip: 30,
  },
  {
    pickup: { place: 'ripple', name: 'Cleo', action: 'Take bike key',
      line: 'Nash lost his bike key on the Monon. Can you take him my spare?' },
    handoff: { place: 'monon', name: 'Nash', action: 'Deliver spare',
      line: 'I painted it orange so I’d see it. Then they put out the barrels.' },
    tip: 18,
  },
  {
    pickup: { place: 'speedway', name: 'Wes', action: 'Carry pit board',
      line: 'Jin needs this board in pit lane. Keep the chalk side up.' },
    handoff: { place: 'pit', name: 'Jin', action: 'Hand over board',
      line: '“Call your mother.” She buys one lap of sponsorship every year.' },
    tip: 22,
  },
]

type Stop = Contact & ({ heal: number } | { job: Errand })
const stops: Partial<Record<Place, Stop>> = {
  hospital: { name: 'Sal', action: 'Get first aid', heal: 50,
    line: 'Hold still. You can tell me what happened after I finish the wrap.' },
  mass: { name: 'Moe', action: 'Try the soup', heal: 20,
    line: 'On the house. The cast ordered for twenty and the play’s a monologue.' },
  canal: { name: 'Luz', action: 'Get cold water', heal: 10,
    line: 'Here, have my spare. I freeze one bottle for the walk back.' },
}
for (const job of errands) {
  stops[job.pickup.place] = { ...job.pickup, job }
  stops[job.handoff.place] = { ...job.handoff, job }
}

export class Encounters {
  private contact({ place, distance }: Context, progress: Progress) {
    const person = stops[place]
    // Leave room to meet on adjacent sidewalks outside garage and pit prompts.
    if (!person || distance > 135 || progress.health <= 0) return null
    const last = progress.crowdFavors?.[place]
    if ('heal' in person) {
      if (progress.health >= 100 || (last !== undefined && progress.stats.playSeconds - last < 300)) return null
      return person
    }
    if (last !== undefined) return null
    const pickup = person.job.pickup.place
    return place === pickup || progress.crowdFavors?.[pickup] !== undefined ? person : null
  }

  offer(context: Context, progress: Progress): Offer | null {
    return this.contact(context, progress)
  }

  interact(context: Context, progress: Progress): Reply | null {
    const person = this.contact(context, progress)
    if (!person) return null
    progress.crowdFavors = { ...progress.crowdFavors, [context.place]: progress.stats.playSeconds }
    const { name, line } = person
    if ('heal' in person) {
      progress.health = Math.min(100, progress.health + person.heal)
      return { name, line, message: `Health · ${Math.ceil(progress.health)} / 100` }
    }
    const { pickup, handoff, tip } = person.job
    if (context.place === pickup.place) {
      const message = `${handoff.name} · ${names[handoff.place]} · $${tip} on delivery`
      return { name, line, message, destination: handoff.place }
    }
    progress.cash += tip
    return { name, line, message: `Favor complete · +$${tip}`, completed: handoff.place }
  }
}
