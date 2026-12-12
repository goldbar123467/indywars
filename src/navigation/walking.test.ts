import { expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import manifest from '../../public/assets/manifest.json'
import { at } from '../gameplay/locations'
import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import type { MapData, Road } from '../world/assets'
import { Network, Router, type Point, type XY } from '../world/graph'
import type { GpsMessage } from './gps.worker'
import { Navigation } from './index'
import { landmarks } from './landmarks'
import { streetProbe, WalkingAccess, walkingEnd, walkingRouter } from './walking'

function road(points: XY[], oneway = 'no', kind = 'residential'): Road {
  return { points, oneway, class: kind, width: 9, lanes: 2, speed: null, id: 0, name: '' }
}

const network = (...roads: Road[]) => new Network({ roads } as MapData)
const street = road(
  [
    [0, 0],
    [60, 0],
    [120, 0],
    [180, 0],
  ],
  'yes',
)
const start = { x: 165, z: 0 }
const end = { x: 12, z: 0 }
function gameFor(net: Network) {
  return {
    net,
    pose: start,
    destination: end,
    driving: true,
    path: [] as Point[],
    shops: [],
  } as unknown as Game
}

it('switches routes on exit and re-entry without changing vehicle one-way rules', () => {
  const game = gameFor(network(street))
  const nav = new Navigation(game)
  nav.update(null, {} as Settings)
  expect(game.path).toEqual([])
  game.driving = false
  nav.update(null, {} as Settings)
  expect(game.path.slice(1)).toEqual([start, { x: 120, z: 0 }, { x: 60, z: 0 }, end])
  game.driving = true
  nav.update(null, {} as Settings)
  expect(game.path).toEqual([])
  expect(game.net.route(start, end)).toEqual([])
})

it('avoids a motorway shortcut and reaches the precise entrance from the facing street', () => {
  const net = network(
    road(
      [
        [0, 0],
        [60, 0],
        [120, 0],
      ],
      'yes',
      'motorway_link',
    ),
    road(
      [
        [0, 0],
        [0, 40],
        [60, 40],
        [120, 40],
        [120, 0],
      ],
      '-1',
    ),
    road([
      [101, 0],
      [101, 40],
    ]),
  )
  const access = new WalkingAccess(net)
  expect(access.collect()).toBe(true)
  const router = walkingRouter(net.routingData(), access.flags)
  const from = walkingEnd(net, { x: 0, z: 0 })
  const door = { x: 108, z: 7 }
  const to = walkingEnd(net, door, streetProbe(door, Math.PI / 2))
  const path = router.route(from, to)
  expect(path).toContainEqual({ x: 60, z: 40 })
  expect(path).not.toContainEqual({ x: 60, z: 0 })
  expect(path.at(-2)).toEqual({ x: 120, z: expect.closeTo(7, 6) })
  expect(path.at(-1)).toEqual(door)
})

it('walks directly from the pavement to a nearby door', () => {
  const game = gameFor(network(street))
  game.shops = [{ ...end, id: 'grocer', name: 'Grocer', yaw: 0, kind: 'market', width: 14 }]
  Object.assign(game, { driving: false, pose: { x: 16, z: 7 } })
  new Navigation(game).update(null, {} as Settings)
  expect(game.path).toEqual([game.pose, end])
})

it('rejects a pending vehicle route after exiting the car and sends pedestrian access once', () => {
  const worker = {
    postMessage: vi.fn<(data: GpsMessage) => void>(),
    onmessage: vi.fn<(e: { data: Point[] }) => void>(),
  }
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        return worker
      }
    },
  )
  try {
    const game = gameFor(network(street))
    const nav = new Navigation(game)
    nav.update(null, {} as Settings)
    game.driving = false
    worker.onmessage({ data: [start, end] })
    expect(game.path).toEqual([])
    nav.update(null, {} as Settings)
    expect(worker.postMessage.mock.lastCall?.[0]).toMatchObject({
      walking: true,
      flags: expect.any(Uint8Array),
    })
    worker.onmessage({ data: [start, end] })
    Object.assign(game, { destination: { x: 52, z: 0 } })
    nav.update(null, {} as Settings)
    expect(worker.postMessage.mock.lastCall?.[0]).toMatchObject({ walking: true, flags: undefined })
  } finally {
    vi.unstubAllGlobals()
  }
})

it('routes from Monument Circle to each packaged storefront and landmark', () => {
  const map = JSON.parse(
    gunzipSync(readFileSync('public/assets/' + manifest.map.file)).toString(),
  ) as MapData
  const shops: (Point & { yaw: number; id: string })[] = ['shops', 'bank'].flatMap(
    (key) => JSON.parse(readFileSync('public/' + key + '/index.json', 'utf8')).shops,
  )
  const net = new Network(map)
  const access = new WalkingAccess(net)
  while (!access.collect()) {
    // Drain the same bounded batches that run once per HUD update in play.
  }
  const graph = net.routingData()
  const router = walkingRouter(graph, access.flags)
  const car = new Router(graph)
  const driveFrom = net.snap(at('circle'))
  const from = walkingEnd(net, at('circle'))
  const failures = shops.filter((shop) => {
    const probe = streetProbe(shop, shop.yaw)
    const path = router.route(from, walkingEnd(net, shop, probe))
    const driving = car.route(driveFrom, { ...net.snap(probe), x: shop.x, z: shop.z })
    return [path, driving].some((route) => route.at(-1)?.x !== shop.x || route.at(-1)?.z !== shop.z)
  })
  expect(shops.length).toBeGreaterThan(0)
  expect(failures.map((s) => s.id)).toEqual([])
  for (const landmark of landmarks) {
    expect(router.route(from, walkingEnd(net, landmark)).at(-1), landmark.name).toEqual({
      x: landmark.x,
      z: landmark.z,
    })
  }
}, 15000)
