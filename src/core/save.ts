import { get, set, del } from 'idb-keyval'
import { start, type Pose } from '../gameplay/drive'
import type { Model } from '../physics/car'
import tuning from '../gameplay/vehicles.json'
export const slots = ['auto', '1', '2', '3'] as const
export type Slot = (typeof slots)[number]
export type Upgrades = { paint: string; rims: string; engine: number; brakes: number; tires: number }
export const stock = (): Upgrades => ({ paint: '', rims: '', engine: 0, brakes: 0, tires: 0 })
export const fresh = () => ({
  cash: 450,
  health: 100,
  armor: 50,
  done: [] as string[],
  gold: [] as number[],
  jumps: [] as number[],
  garage: { coupe: stock() } as Partial<Record<Model, Upgrades>>,
  stats: {
    distance: 0,
    foot: 0,
    escapes: 0,
    fares: 0,
    deliveries: 0,
    races: 0,
    crashes: 0,
    bestLap: 0,
    arrests: 0,
    playSeconds: 0,
  },
  radio: 0,
  tutorial: true,
})
export type Progress = ReturnType<typeof fresh>
export const defaults = () => ({
  master: 0.52,
  effects: 0.68,
  radio: 0.34,
  engine: 0.48,
  subtitles: true,
  reduceMotion: false,
  colorblind: false,
  hud: 1,
  sensitivity: 1,
  invert: false,
  gamepad: true,
  remap: {} as Record<string, string>,
  fov: 58,
  preset: 'High',
  scale: 1,
  filter: 'Default',
  effectsEnabled: {} as Record<string, boolean>,
  traffic: 1,
  peds: 1,
  foliage: 1,
  distance: 640,
  particles: 1,
  shadows: true,
  auto: true,
  speedometer: true,
  imperial: true,
})
export type Settings = ReturnType<typeof defaults>
export type Snapshot = {
  version: 2
  time: number
  car: Pose
  model: Model
  onFoot: Pose | null
  progress: Progress
  hour: number
  weather: string
  season: string
  hp: number
}
type Old = { version: 1; car: Pose }
function valid(p: unknown, limit = 20500): p is Pose {
  if (!p || typeof p !== 'object' || !('x' in p && 'z' in p && 'yaw' in p)) return false
  const { x, z, yaw } = p
  return (
    typeof x === 'number' &&
    typeof z === 'number' &&
    typeof yaw === 'number' &&
    [x, z, yaw].every(Number.isFinite) &&
    Math.max(Math.abs(x), Math.abs(z)) <= limit
  )
}
export function migrate(raw: unknown): Old | null {
  if (!raw || typeof raw !== 'object' || !('version' in raw)) return null
  const p = raw.version === 0 ? raw : raw.version === 1 && 'car' in raw ? raw.car : null
  return valid(p) ? { version: 1, car: { x: p.x, z: p.z, yaw: p.yaw } } : null
}
export function readSave(raw: unknown): Snapshot | null {
  const old = migrate(raw)
  if (old)
    return {
      version: 2,
      time: 0,
      car: old.car,
      model: 'coupe',
      onFoot: null,
      progress: fresh(),
      hour: 12,
      weather: 'clear',
      season: 'summer',
      hp: 100,
    }
  const s = raw as Snapshot
  if (
    s?.version !== 2 ||
    !valid(s.car) ||
    (s.onFoot && !valid(s.onFoot)) ||
    !Object.hasOwn(tuning, s.model) ||
    !s.progress ||
    !Array.isArray(s.progress.done) ||
    !Array.isArray(s.progress.gold) ||
    !Number.isFinite(s.progress.cash)
  )
    return null
  return {
    ...s,
    progress: { ...fresh(), ...s.progress, stats: { ...fresh().stats, ...s.progress.stats } },
  }
}
export const loadSettings = async (): Promise<Settings> => ({
  ...defaults(),
  ...(await get('cc:settings')),
})
export const saveSettings = (prefs: Settings) => set('cc:settings', prefs)
export const storeSlot = (id: Slot, data: Snapshot) => set('cc:game:' + id, data)
export async function loadSlot(id: Slot) {
  return readSave((await get('cc:game:' + id)) ?? (id === '1' ? await get('cc:position') : null))
}
export const eraseSlot = async (id: Slot) => {
  await del('cc:game:' + id)
  if (id === '1') await del('cc:position')
}
export const newSave = (): Snapshot => ({
  version: 2,
  car: { ...start },
  model: 'coupe',
  time: Date.now(),
  onFoot: null,
  progress: fresh(),
  hour: 16.4,
  weather: 'clear',
  season: 'summer',
  hp: 100,
})
