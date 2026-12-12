import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import R from '@dimforge/rapier3d-compat'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import manifest from '../../public/assets/manifest.json'
import { EventsBus } from '../core/events'
import { start } from '../gameplay/drive'
import { Heat } from '../gameplay/heat'
import { at } from '../gameplay/locations'
import { views } from '../debug/bookmarks'
import { STEP, type Car } from '../physics/car'
import type { MapData, Manifest } from '../world/assets'
import { dist, Network } from '../world/graph'
import { Population } from '../world/traffic'
import { StreetSpace, vehicleCovers } from './clearance'
import { shops } from '../../public/shops/index.json'

let world: R.World
let net: Network
let space: StreetSpace
let pop: Population
let car: Car
const fleet = manifest as unknown as Manifest
beforeAll(async () => {
  await R.init()
  const map = JSON.parse(
    gunzipSync(readFileSync('public/assets/' + manifest.map.file)).toString(),
  ) as MapData
  net = new Network(map)
  space = new StreetSpace(map)
}, 15000)
beforeEach(() => {
  world = new R.World({ x: 0, y: -9.81, z: 0 })
  pop = new Population(net, world, fleet, new Heat(), new EventsBus())
  pop.space = space
  pop.shops = () => shops
  car = { pose: start, model: 'coupe', elevation: 0, speed: 0, horn: 0, impact: 0 } as Car
})
afterEach(() => world.free())

it('detects a wall within one stride and turns an authored walker around', () => {
  world.createCollider(R.ColliderDesc.cuboid(5, 1, 0.025).setTranslation(6, 1, 114.5))
  world.step()
  const p = { x: 6, z: 115, yaw: 0 }
  const n = pop.person(p)
  n.circuit = [
    { x: 6, z: 110 },
    { x: 6, z: 125 },
  ]
  expect(pop.visible(p, { x: 6, z: 114.3 })).toBe(false)
  expect(pop.canStand({ ...p, z: 114.7 }, car.pose)).toBe(false)
  let minZ = p.z
  for (let i = 0; i < 180; i++) {
    pop.time += STEP * 2
    pop.pedestrians(car, car.pose, STEP * 2)
    minZ = Math.min(minZ, n.p.z)
  }
  expect(minZ).toBeGreaterThan(114.78)
  expect(n.p.z).toBeGreaterThan(116)
})

it('keeps walkers outside the long chassis of a parked bus', () => {
  const bus = pop.driver({ x: 6, z: 110, yaw: 0 }, 'bus', true)
  const n = pop.person({ x: 6, z: 118, yaw: 0 })
  n.circuit = [
    { x: 6, z: 99 },
    { x: 6, z: 123 },
  ]
  expect(pop.canStand({ x: 6, z: 114.8, yaw: 0 }, car.pose)).toBe(false)
  for (let i = 0; i < 240; i++) {
    pop.time += STEP * 2
    pop.pedestrians(car, car.pose, STEP * 2)
    expect(vehicleCovers(n.p, bus.p, bus.kind, fleet, 0)).toBe(false)
  }
})

it('disables traffic contacts and civilian impact events when entering an empty run', () => {
  const driver = pop.driver({ ...start, z: 116 }, 'taxi', false)
  pop.physics(driver, 12)
  expect(driver.body).not.toBeNull()
  pop.empty = true
  pop.physics(driver, 12)
  expect(driver.body).toBeNull()
  const n = pop.person(start)
  car.speed = 14
  let crimes = 0
  pop.events.on('crime', () => crimes++)
  pop.pedestrians(car, start, STEP * 2)
  expect(n.state).not.toBe('knockdown')
  expect(crimes).toBe(0)
})

it('dispatches distinct patrols and keeps active drivers within the High limit', () => {
  pop.heat.set(3, start)
  for (let i = 0; i < 4; i++) {
    pop.tickNo = i * 24
    pop.spawn(start, start)
  }
  const units = [...pop.cars].filter((v) => v.police)
  expect(units).toHaveLength(4)
  for (const a of units) {
    expect(dist(a.p, start)).toBeGreaterThanOrEqual(54)
    for (const b of units) if (a !== b) expect(dist(a.p, b.p)).toBeGreaterThanOrEqual(16)
  }
  expect([...pop.cars].filter((v) => !v.park).length).toBeLessThanOrEqual(40)
})

it('preserves the authored group, caps the population and keeps visible pedestrians moving', () => {
  for (const [pose, limit] of [
    [start, 80],
    [views.title.pose, 28],
    [net.closest(at('mass')).p, 80],
    [net.closest(at('ripple')).p, 80],
  ] as const) {
    pop.clear()
    pop.empty = true
    pop.radius = limit === 28 ? 145 : 225
    car.pose = pose
    const { eye, target } = views.title
    const yaw = pose === views.title.pose ? Math.atan2(eye[0] - target[0], eye[2] - target[2]) : pose.yaw
    let visible = 0,
      moving = 0,
      clips = 0,
      overlaps = 0,
      minCar = Infinity,
      roll = 0,
      traffic = 0
    for (let i = 0; i < 3600; i++) {
      pop.tick(car, pose, true)
      if (i === 0 && (pose === start || pose === views.title.pose))
        expect([...pop.people].filter((n) => n.circuit)).toHaveLength(21)
      if (i % 6 !== 0) continue
      for (const v of pop.cars) {
        minCar = Math.min(minCar, dist(v.p, pose))
        if (!v.park) {
          traffic++
          if (v.speed > 0.6) roll++
        }
      }
      for (const n of pop.people) {
        if (space.blocked(n.p)) clips++
        for (const v of pop.cars) if (vehicleCovers(n.p, v.p, v.kind, fleet, 0)) overlaps++
        const d = dist(n.p, pose)
        if (
          d > 65 ||
          (pose.z - n.p.z) * Math.cos(yaw) + (pose.x - n.p.x) * Math.sin(yaw) < 0.55 * d ||
          !pop.visible(pose, n.p)
        )
          continue
        visible++
        if (dist(n.p, n.prev) > 0.02) moving++
      }
    }
    expect(pop.people.rows.size).toBeLessThanOrEqual(limit)
    expect([...pop.cars].every((v) => !v.body)).toBe(true)
    expect(visible / 600).toBeGreaterThan(limit === 28 ? 2 : 12)
    expect(roll / traffic).toBeGreaterThan(0.45)
    expect(moving / visible).toBeGreaterThan(0.65)
    if (pose === views.title.pose) expect(minCar).toBeGreaterThan(5)
    expect(clips).toBe(0)
    expect(overlaps).toBe(0)
  }
}, 30000)
