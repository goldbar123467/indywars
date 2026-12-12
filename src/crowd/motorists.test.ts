import type R from '@dimforge/rapier3d-compat'
import { expect, it } from 'vitest'
import manifest from '../../public/assets/manifest.json'
import { EventsBus } from '../core/events'
import { Heat } from '../gameplay/heat'
import { STEP, type Car } from '../physics/car'
import type { MapData } from '../world/assets'
import { along, dist, Network } from '../world/graph'
import { Population } from '../world/traffic'
import { drive } from './motorists'

function fixture(lanes = 1, bend = false) {
  const net = new Network({
    roads: [
      {
        points: [[0, 60], [0, 0], bend ? [70, 0] : [0, -70]],
        class: 'tertiary',
        width: 12,
        oneway: 'yes',
        id: 1,
        speed: null,
        name: 'Test',
        lanes,
      },
    ],
  } as MapData)
  const { sedan, bus, coupe } = manifest
  const pop = new Population(net, {} as R.World, { sedan, bus, coupe }, new Heat(), new EventsBus())
  pop.visible = () => true
  const [first, second] = net.edges
  const v = pop.driver(along(first, 35, 0), 'sedan', false, first, 35)
  const hero = { pose: { x: 160, z: 0, yaw: 0 }, model: 'coupe', speed: 0, elevation: 0 } as Car
  const run = (seconds: number) => {
    for (let i = 0; i < seconds / STEP; i++) {
      drive(pop, v, hero, hero.pose)
      pop.time += STEP
      pop.tickNo++
    }
  }
  return { first, second, pop, hero, v, run }
}

it('holds a bumper gap behind a bus across a segment boundary, then resumes', () => {
  const { second, pop, v, run } = fixture()
  const bus = pop.driver(along(second, 3, 0), 'bus', true, second, 3)
  run(8)
  expect(v.speed).toBeLessThan(0.1)
  expect(dist(bus.p, v.p)).toBeGreaterThan(8)
  expect(dist(bus.p, v.p)).toBeLessThan(11)
  pop.remove(bus)
  run(5)
  expect(v.edge).toBe(second)
  expect(v.speed).toBeGreaterThan(5)
})

it('yields to a crossing walker and releases the lane when clear', () => {
  const { first, pop, v, run } = fixture()
  pop.person({ x: 0.6, z: 8, yaw: -Math.PI / 2 }, first, 52).cross = 1
  run(6)
  expect(v.speed).toBeLessThan(0.15)
  expect(v.p.z).toBeGreaterThan(11)
  pop.people.rows.clear()
  run(3)
  expect(v.p.z).toBeLessThan(8)
})

it('keeps the title car clear while physics is suppressed', () => {
  const { pop, v, hero, run } = fixture()
  pop.empty = true
  hero.pose = { x: 0, z: 5, yaw: 0 }
  run(8)
  expect(v.speed).toBeLessThan(0.1)
  expect(v.p.z).toBeGreaterThan(10)
})

it('changes to a clear adjacent lane without a lateral teleport', () => {
  const { first, pop, v, run } = fixture(2)
  pop.driver(along(first, 50, 0), 'sedan', true, first, 50)
  const initial = v.p
  run(STEP)
  expect(v.lane).toBe(1)
  expect(dist(v.p, initial)).toBeLessThan(0.16)
  run(4)
  expect(v.p.x).toBeCloseTo(1.55)
  expect(v.p.z).toBeLessThan(10)
})

it('follows the pursuit route into arrest range and holds off the hero', () => {
  const { pop, v, hero, run } = fixture()
  hero.pose = { x: 0, z: -48, yaw: 0 }
  pop.heat.set(3, hero.pose)
  v.police = true
  run(10)
  expect(dist(v.p, hero.pose)).toBeLessThan(5)
  expect(dist(v.p, hero.pose)).toBeGreaterThan(4.6)
  expect(v.speed).toBeLessThan(0.1)
})

it('slows before a right-angle pursuit turn and remains inside the streets', () => {
  const { pop, v, hero, run } = fixture(1, true)
  hero.pose = { x: 56, z: 0, yaw: -Math.PI / 2 }
  pop.heat.set(3, hero.pose)
  v.police = true
  let drift = 0
  for (let i = 0; i < 720; i++) {
    run(STEP)
    drift = Math.max(drift, pop.net.closest(v.p).d)
  }
  expect(drift).toBeLessThan(5)
  expect(dist(v.p, hero.pose)).toBeLessThan(5)
})

it('routes a stalled patrol around a blocked lane on a wide street', () => {
  const { pop, v, hero, first, run } = fixture()
  hero.pose = { x: 0, z: -46, yaw: 0 }
  pop.heat.set(3, hero.pose)
  v.police = true
  const stopped = pop.driver(along(first, 55, 0), 'sedan', true, first, 55)
  let closest = Infinity
  for (let i = 0; i < 1200; i++) {
    run(STEP)
    closest = Math.min(closest, dist(v.p, stopped.p))
  }
  expect(closest).toBeGreaterThan(2.2)
  expect(dist(v.p, hero.pose)).toBeLessThan(5)
})

it('waits for a green signal and clears the junction on the next phase', () => {
  const { pop, first, second, v, run } = fixture()
  first.b.signal = true
  pop.time = 12
  run(10)
  expect(v.speed).toBeLessThan(0.1)
  expect(v.p.z).toBeGreaterThan(5)
  run(6)
  expect(v.edge).toBe(second)
})
