import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'
import { start } from '../gameplay/drive'
import type { Game } from '../gameplay/game'
import type { Shop } from '../retail'
import { dist } from '../world/graph'
import {
  destinationGroups,
  directory,
  markerAt,
  nearbyName,
  nearestShops,
  travel,
  visibleMarkers,
  visiblePlaces,
} from './guide'

const shops: Shop[] = ['shops', 'bank'].flatMap(
  (key) => JSON.parse(readFileSync('public/' + key + '/index.json', 'utf8')).shops,
)
const markers = directory(shops)
const shop = markers.find((p) => p.type === 'shop')!
const site = markers.find((p) => p.id === 'site:airport')!
const place = markers.find((p) => p.id === 'speedway')!

test('every entrance has a unique selectable marker at street zoom', () => {
  const entrances = markers.filter((p) => p.type === 'shop')
  expect(entrances).toHaveLength(shops.length)
  expect(new Set(markers.map((p) => p.id)).size).toBe(markers.length)
  for (const p of entrances) {
    expect(markerAt({ x: p.x, z: p.z, scale: 4 }, shops, p)?.id, p.id).toBe(p.id)
  }
})

test('the selected branch survives clustering and is the only shop at county zoom', () => {
  const view = { ...start, scale: 0.03, selected: shop.id }
  expect(visibleMarkers(view, shops).filter((p) => p.type === 'shop')).toEqual([shop])
  expect(markerAt(view, shops, shop)).toBe(shop)
  expect(visiblePlaces(view)).not.toContain(shop.id)
  expect(visiblePlaces({ ...view, selected: 'circle' })).toContain('circle')
  expect(nearbyName(site)).toBe(site.name)
})

test('the map updates when asynchronous catalogs append to the same shop array', () => {
  const active = shops.filter((s) => s.kind === 'bank')
  expect(directory(active).filter((m) => m.type === 'shop')).toHaveLength(active.length)
  active.push(...shops.filter((s) => s.kind !== 'bank'))
  expect(directory(active).filter((m) => m.type === 'shop')).toHaveLength(shops.length)
})

test('shortcuts select the closest entrance by kind and preserve other pinned branches', () => {
  const closest = nearestShops(markers, start)
  expect(closest.length).toBe(new Set(shops.map((s) => s.kind)).size)
  for (const p of closest) {
    const min = Math.min(...shops.filter((s) => s.kind === p.kind).map((s) => dist(start, s)))
    expect(dist(start, p)).toBe(min)
  }
  const groups = destinationGroups(markers, start)
  for (const group of groups) {
    const branches = group.items.filter((p) => p.type === 'shop')
    expect(new Set(branches.map((p) => p.kind)).size).toBe(branches.length)
  }
  const extra = markers.find((p) => !groups.some((g) => g.items.includes(p)))!
  expect(extra.type).toBe('shop')
  expect(destinationGroups(markers, start, extra).flatMap((g) => g.items)).toContain(extra)
})

test('radar caps nearby stores and protects the player arrow and dial edge', () => {
  for (const scale of [0.55, 0.95]) {
    const visible = visibleMarkers({ ...start, scale }, shops, true)
    const stores = visible.filter((p) => p.type === 'shop')
    expect(stores.length).toBeGreaterThan(0)
    expect(stores.length).toBeLessThanOrEqual(2)
    for (const p of visible) {
      expect(dist(start, p) * scale).toBeGreaterThanOrEqual(23)
      expect(dist(start, p) * scale).toBeLessThanOrEqual(89)
      for (const q of visible) if (p !== q) expect(dist(p, q) * scale).toBeGreaterThanOrEqual(21)
    }
  }
})

test('live job and heat locks cover every travel action, including shops and landmarks', () => {
  const game = {
    mission: null,
    heat: { level: 0 },
    travel: vi.fn(),
    travelTo: vi.fn(),
  } as unknown as Game
  for (const lock of [
    { mission: {}, heat: { level: 0 } },
    { mission: null, heat: { level: 1 } },
  ]) {
    Object.assign(game, lock)
    for (const p of markers) expect(travel(game, p)).toBe(false)
    expect(game.travel).not.toHaveBeenCalled()
    expect(game.travelTo).not.toHaveBeenCalled()
  }
  game.heat.level = 0
  expect(travel(game, place)).toBe(true)
  expect(game.travel).toHaveBeenCalledWith('speedway')
  for (const p of [shop, site]) {
    expect(travel(game, p)).toBe(true)
    expect(game.travelTo).toHaveBeenLastCalledWith({ x: p.x, z: p.z }, p.name)
    expect(game.waypoint).toEqual({ x: p.x, z: p.z })
  }
})
