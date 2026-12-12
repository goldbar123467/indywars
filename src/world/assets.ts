import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { Bounds } from '../physics/car'
import type { XY } from './graph'
export const base = (import.meta.env.VITE_ASSET_BASE || '/assets').replace(/\/$/, '') + '/'
export type Road = {
  name: string
  width: number
  points: XY[]
  class: string
  id: number
  oneway: string
  speed: string | null
  lanes: number
}
export type Tile = { key: string; file?: string; bounds: number[]; label?: string }
export type MapData = {
  tiles: Tile[]
  shoreline?: XY[]
  version: number
  roads: Road[]
  buildings: { points: XY[] }[]
  signals: XY[]
  stops: XY[]
  lamps: XY[]
  parking: XY[]
  busStops: XY[]
  potholes: XY[]
  oval: XY[]
  water: { name: string; width: number; points: XY[] }[]
  reservoir: number[]
}
type File = { file: string; bytes: number; tris: number }
export type Manifest = Record<
  string,
  File & { colliders: Bounds[]; lods?: (File & { level: number })[] }
>
async function json<T>(name: string): Promise<T> {
  const res = await fetch(base + name)
  if (!res.ok) throw Error(name + ' failed with HTTP ' + res.status)
  if (name.endsWith('.gz') && res.body) {
    const buffer = await res.arrayBuffer()
    if (new Uint8Array(buffer)[0] !== 31) return JSON.parse(new TextDecoder().decode(buffer))
    return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  }
  return res.json()
}
export async function assets() {
  const manifest = await json<Manifest>('manifest.json')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const cache = new Map<string, Promise<GLTF>>()
  function load(key: string, level = 0) {
    const m = manifest[key]
    const file = (m.lods?.find((l) => l.level === level) ?? m).file
    if (!cache.has(file)) cache.set(file, loader.loadAsync(base + file))
    return cache.get(file)!
  }
  const scene = async (key: string) => (await load(key)).scene
  const [city, car, cone, barrel, map, player, streets] = await Promise.all([
    scene('downtown'),
    scene('coupe'),
    scene('cone'),
    scene('barrel'),
    json<MapData>(manifest.map.file),
    load('player'),
    scene('streets'),
  ])
  if (map.version !== 1 || !city.getObjectByName('COL_walls')) throw Error('Incompatible district')
  return { city, car, cone, barrel, manifest, map, player, streets, load }
}
export type Assets = Awaited<ReturnType<typeof assets>>
