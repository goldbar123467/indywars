import type { Pose } from '../gameplay/drive'
export type Sound =
  | 'jump'
  | 'door'
  | 'hit'
  | 'collect'
  | 'siren'
  | 'slide'
  | 'horn'
  | 'bad'
  | 'reward'
  | 'thunder'
  | 'click'
  | 'splash'
  | 'swing'
  | 'step'
type Events = {
  sound: Sound
  message: string
  dialogue: string
  autosave: boolean
  crime: number
  impact: Pose
}
export class EventsBus {
  private bus = new EventTarget()
  on<K extends keyof Events>(name: K, fn: (arg: Events[K]) => void) {
    this.bus.addEventListener(name, (e) => fn((e as CustomEvent).detail))
  }
  emit<K extends keyof Events>(name: K, value: Events[K]) {
    this.bus.dispatchEvent(new CustomEvent(name, { detail: value }))
  }
}
export class Components<C> {
  private ids = 0
  readonly rows = new Map<number, C>()
  add(row: C) {
    const id = ++this.ids
    this.rows.set(id, row)
    return id
  }
  remove(id: number) {
    this.rows.delete(id)
  }
  [Symbol.iterator]() {
    return this.rows.values()
  }
}
