import type { Game } from '../gameplay/game'
import type { Input } from '../core/input'
import type { Snapshot, Slot, Settings } from '../core/save'
import type { View } from '../render/view'
import type { Shot } from '../debug/bookmarks'
import type { Stats } from '../debug/metrics'
export type Menu =
  | 'title'
  | 'pause'
  | 'debug'
  | 'settings'
  | 'credits'
  | 'map'
  | 'jobs'
  | 'photo'
  | 'stats'
  | 'saves'
  | 'garage'
  | 'failed'
  | null
export type HUD = {
  menu: Menu
  view: View
  game: Game
  input: Input
  settings: Settings
  slots: Partial<Record<Slot, Snapshot | null>>
  stats: Stats
  road: string
  hint: boolean
  message: string
  dialogue: string
  action: (key: string) => void
  jump: (shot: Shot) => void
  mapFile: string
  inTitle: boolean
}
