import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { Bounds } from '../physics/car'
export const base = (import.meta.env.VITE_ASSET_BASE || '/assets').replace(/\/$/, '') + '/'
export type Road = { name: string; width: number; points: [number, number][] }
export type MapData = { version: number; roads: Road[]; buildings: { points: [number, number][] }[] }
type Manifest = Record<
  'coupe' | 'barrel' | 'cone' | 'downtown' | 'map',
  { file: string; colliders: Bounds[] }
>
async function json<T>(name: string): Promise<T> {
  const res = await fetch(base + name)
  if (!res.ok) throw Error(name + ' failed with HTTP ' + res.status)
  return res.json()
}
export async function assets() {
  const manifest = await json<Manifest>('manifest.json')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const glb = async (key: keyof Manifest) => (await loader.loadAsync(base + manifest[key].file)).scene
  const [city, car, cone, barrel, map] = await Promise.all([
    glb('downtown'),
    glb('coupe'),
    glb('cone'),
    glb('barrel'),
    json<MapData>(manifest.map.file),
  ])
  if (map.version !== 1 || !city.getObjectByName('COL_walls')) throw Error('Incompatible district')
  return { city, car, cone, barrel, manifest, map }
}
export type Assets = Awaited<ReturnType<typeof assets>>
