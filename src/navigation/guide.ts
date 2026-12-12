import type { Game } from '../gameplay/game'
import { at, district, names, type Place } from '../gameplay/locations'
import type { Shop } from '../retail'
import { dist, type Point } from '../world/graph'
import { landmarks } from './landmarks'
import type { MapView } from './symbols'

type ShopMarker = Point & {
  type: 'shop'
  id: string
  name: string
  kind: Shop['kind']
  yaw: number
  area: string
}
export type Marker =
  | (Point & { type: 'place'; id: Place; name: string })
  | (Point & { type: 'landmark'; id: string; name: string })
  | ShopMarker

// Retain the gameplay keys for existing bookmarks. Scope the other IDs so
// a shop like "market" can never capture a street or mission destination.
export const destinations: Place[] = [
  'circle',
  'garage',
  'shop',
  'steps',
  'mass',
  'canal',
  'stadium',
  'speedway',
  'ripple',
  'lake',
  'hospital',
  'police',
  'rail',
  'state',
  'hoops',
  'tower',
  'library',
  'monon',
  'pit',
  'bridge',
  'ramp',
  'belt',
]
const places = destinations.map((id) => ({ ...at(id), id, name: names[id], type: 'place' as const }))
const sites = landmarks.map((p) => ({ ...p, id: 'site:' + p.id, type: 'landmark' as const }))
const fixed = [...places, ...sites]
const cache = new WeakMap<readonly Shop[], Marker[]>()

export function nearbyName(pose: Point) {
  let closest = 650
  let name = ''
  for (const site of sites) {
    const d = dist(site, pose)
    if (d < closest) {
      closest = d
      name = site.name
    }
  }
  return name || district(pose)
}

export function directory(shops: readonly Shop[] = []): Marker[] {
  if (!shops.length) return fixed
  const known = cache.get(shops)
  if (known && known.length === fixed.length + shops.length) return known
  const list: Marker[] = [...fixed]
  for (const { x, z, id, kind, name, yaw } of shops) {
    const area = corridors[id.split('-', 1)[0]] ?? nearbyName({ x, z })
    list.push({ x, z, id: 'shop:' + id, kind, name, yaw, area, type: 'shop' })
  }
  cache.set(shops, list)
  return list
}

export function nearestShops(markers: Marker[], pose: Point) {
  const nearest = new Map<Shop['kind'], ShopMarker>()
  for (const m of markers) {
    if (m.type !== 'shop') continue
    const current = nearest.get(m.kind)
    if (!current || dist(m, pose) < dist(current, pose)) nearest.set(m.kind, m)
  }
  return [...nearest.values()]
}

// The placement tool prefixes branch IDs with the commercial corridor. The
// original four storefronts predate the prefixes and are on South Meridian.
const corridors: Record<string, string> = {
  meridian: 'Mile Square',
  center: 'Mile Square',
  ripple: 'Broad Ripple',
  mass: 'Mass Ave',
  fountain: 'Fountain Square',
  speedway: 'Speedway',
}

export function destinationGroups(markers: Marker[], pose: Point, selected?: Marker) {
  const sorted = [...markers].sort((a, b) => a.name.localeCompare(b.name))
  const groups: { label: string; items: Marker[] }[] = [
    { label: 'Landmarks', items: sorted.filter((m) => m.type === 'landmark') },
    { label: 'Districts & places', items: sorted.filter((m) => m.type === 'place') },
  ]
  const areas = new Map<string, ShopMarker[]>()
  for (const shop of sorted) {
    if (shop.type !== 'shop') continue
    const items = areas.get(shop.area) ?? []
    items.push(shop)
    areas.set(shop.area, items)
  }
  // Show one branch per kind in each district. A pin placed directly on the
  // map can target any door, so retain that exact branch in the selector.
  for (const [area, shops] of areas) {
    const items = nearestShops(shops, pose)
    if (selected?.type === 'shop' && shops.includes(selected) && !items.includes(selected))
      items.push(selected)
    groups.push({ label: area + ' · Shops', items })
  }
  return groups
}

// The renderer, label placement and hit test must agree on which marker
// survives a collision. The chosen pin wins even in the county overview.
export function visibleMarkers(view: MapView, shops: readonly Shop[] = [], radar = false) {
  let markers = directory(shops)
  if (radar) {
    markers = markers
      .filter((marker) => {
        const radius = dist(marker, view) * view.scale
        return radius >= 23 && radius <= 89
      })
      .sort((a, b) => dist(a, view) - dist(b, view))
  }
  const out: Marker[] = []
  const selected = view.selected && markers.find((p) => p.id === view.selected)
  if (selected && !radar) out.push(selected)
  const spacing2 = ((radar ? 21 : 27) / view.scale) ** 2
  let stores = 0
  for (const marker of markers) {
    if (marker.type === 'shop' && (radar ? stores >= 2 : view.scale < 0.18)) continue
    if (out.some((p) => (p.x - marker.x) ** 2 + (p.z - marker.z) ** 2 < spacing2)) continue
    out.push(marker)
    if (marker.type === 'shop') stores++
  }
  return out
}

export function visiblePlaces(view: MapView) {
  return visibleMarkers(view).flatMap((p) => (p.type === 'place' ? [p.id] : []))
}

export function markerAt(view: MapView, shops: readonly Shop[], point: Point) {
  return visibleMarkers(view, shops).find((p) => dist(point, p) * view.scale <= 13)
}

export function travel(game: Game, marker: Marker) {
  // Read live state at activation, even if the map rendered before heat rose.
  if (game.mission || game.heat.level) return false
  if (marker.type === 'place') game.travel(marker.id)
  else {
    const pin = { x: marker.x, z: marker.z }
    game.travelTo(pin, marker.name)
    // The car arrives on a street. Some entrances are over 100 m from it.
    game.waypoint = pin
  }
  return true
}
