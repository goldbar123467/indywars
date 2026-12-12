import { district, districts, names, places, type Place } from '../gameplay/locations'
import type { Point } from '../world/graph'
import type { Context, Ped } from './types'

const keys = Object.keys(places) as Place[]
const areas = new Map([...districts, 'belt' as const].map((key) => [names[key], key] as const))

export function neighborhood(p: Point, hour: number, weather: string, time: number): Context {
  let place: Place = 'circle'
  let best = Infinity
  for (const key of keys) {
    const [x, z] = places[key]
    const d2 = (x - p.x) ** 2 + (z - p.z) ** 2
    if (d2 < best) {
      place = key
      best = d2
    }
  }
  return {
    place,
    distance: Math.sqrt(best),
    district: areas.get(district(p)) ?? 'circle',
    hour,
    time,
    night: hour < 6 || hour >= 21,
    wet: weather === 'rain' || weather === 'thunderstorm',
  }
}

// Keep most of the city's random wardrobe. Weight a minority of new arrivals
// toward work uniforms, hi-vis crews, or the evening crowd. Never reskin a rig.
export function dress(ped: Ped, id: number, c: Context) {
  if (id % 3 || ped.state !== 'walk') return
  const first = ped.offset < 0.5
  if (c.district === 'speedway' || c.district === 'ramp' || c.place === 'garage')
    ped.skin = first ? 'npc5' : 'npc2'
  else if (c.night || c.wet || c.hour >= 18) ped.skin = first ? 'npc6' : 'npc3'
  else if (c.district === 'circle') ped.skin = first ? 'npc2' : 'npc1'
  else ped.skin = first ? 'npc1' : 'npc4'
}
