import type { Place } from '../gameplay/locations'
import type { Population } from '../world/traffic'

export type Ped = ReturnType<Population['person']>
export type Neighbor = { ped: Ped; id: number; d2: number }
export type Context = {
  place: Place
  distance: number
  district: Place
  hour: number
  wet: boolean
  night: boolean
  time: number
}

// Traffic owns crossing, recovery and panic. Unknown states also take precedence.
const socialStates = new Set(['walk', 'idle', 'talk', 'phone', 'wave', 'dance'])
export function available(ped: Ped): boolean {
  return !ped.cross && socialStates.has(ped.state)
}
