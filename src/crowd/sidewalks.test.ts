import R from '@dimforge/rapier3d-compat'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { EventsBus } from '../core/events'
import { Heat } from '../gameplay/heat'
import type { MapData, Road } from '../world/assets'
import { along, Network } from '../world/graph'
import { Population } from '../world/traffic'
import { nextStep, turnBack } from './sidewalks'

let world: R.World
beforeAll(async () => {
  await R.init()
  world = new R.World({ x: 0, y: -9.81, z: 0 })
})
afterAll(() => world.free())

function junction(roll = 0.9, roadClass = 'residential') {
  const main: Road = {
    name: 'Main',
    width: 10,
    points: [
      [0, 40],
      [0, 0],
      [0, -40],
    ],
    class: 'residential',
    id: 1,
    oneway: 'yes',
    speed: null,
    lanes: 2,
  }
  const side: Road = {
    ...main,
    name: 'Side',
    width: 8,
    points: [
      [40, 0],
      [0, 0],
    ],
    id: 2,
    class: roadClass,
  }
  const net = new Network({ roads: [main, side], signals: [[0, 0]] } as MapData)
  const pop = new Population(net, world, {}, new Heat(), new EventsBus())
  const edge = net.edges[0]
  const ped = pop.person(along(edge, 34.8, 0, 1), edge, 34.8, 1)
  pop.random = () => roll
  return { pop, ped, edge }
}

const dt = 1 / 30
it('uses real progress, and can retrace a one-way street without changing the road graph', () => {
  const { pop, ped, edge } = junction()
  ped.p = along(edge, 10, 0, 1)
  for (let i = 0; i < 300; i++) nextStep(pop, ped, dt)
  expect(ped.s).toBeCloseTo(10)
  expect(ped.edge).toBe(edge)
  turnBack(ped)
  expect(ped.s).toBeCloseTo(30)
  const target = nextStep(pop, ped, dt)!
  expect(target.x).toBeCloseTo(ped.p.x)
  expect(target.z).toBeGreaterThan(ped.p.z)
  expect(edge.b.out).toHaveLength(1)
})

it('waits for a fresh parallel green and walks all the way to the opposite curb', () => {
  const { pop, ped } = junction()
  pop.time = 18
  expect(nextStep(pop, ped, dt)).toBeNull()
  pop.time = 9
  expect(nextStep(pop, ped, dt)).toBeNull()
  pop.time = 25
  const goal = nextStep(pop, ped, dt)!
  expect(goal.z).toBeCloseTo(-5.2)
  expect(goal.x).toBeCloseTo(6.2)
  ped.p = { ...ped.p, z: 0 }
  pop.time = 38
  expect(nextStep(pop, ped, dt)).toEqual(goal)
  expect(ped.cross).toBe(1)
  ped.p = { ...ped.p, ...goal }
  expect(nextStep(pop, ped, dt)!.z).toBeLessThan(goal.z)
  expect(ped.cross).toBe(0)
})

it('returns across a blocked crosswalk without stopping for a light in the road', () => {
  const { pop, ped } = junction()
  const start = ped.p
  nextStep(pop, ped, dt)
  ped.p = { ...start, z: 0 }
  pop.time = 18
  turnBack(ped)
  expect(nextStep(pop, ped, dt)!.z).toBeCloseTo(start.z)
  expect(ped.cross).toBe(1)
  ped.p = start
  expect(nextStep(pop, ped, dt)!.z).toBeGreaterThan(start.z)
  expect(ped.cross).toBe(0)
})

it('turns the corner without crossing and leaves restricted roadways alone', () => {
  const { pop, ped } = junction(0.1)
  pop.time = 18
  const turn = nextStep(pop, ped, dt)!
  expect(turn.x).toBeGreaterThan(ped.p.x)
  expect(turn.z).toBeCloseTo(ped.p.z)
  expect(ped.cross).toBe(0)
  for (const type of ['motorway', 'motorway_link', 'raceway']) {
    const j = junction(0.1, type)
    expect(nextStep(j.pop, j.ped, dt)!.x).toBeCloseTo(j.ped.p.x)
  }
})

it('keeps the authored promenade cycle and tags its crossing legs', () => {
  const { pop, ped } = junction()
  const west = { x: -11.6, z: 104 },
    east = { x: 6, z: 104 },
    shop = { x: 7, z: 123 }
  ped.circuit = [west, east, shop, east]
  ped.p = { ...ped.p, ...west }
  expect(nextStep(pop, ped, dt)).toBe(east)
  expect(ped.cross).toBe(1)
  ped.p = { ...ped.p, ...east }
  expect(nextStep(pop, ped, dt)).toBe(shop)
  expect(ped.cross).toBe(0)
  turnBack(ped)
  expect(nextStep(pop, ped, dt)).toBe(west)
  expect(ped.circuit).toHaveLength(4)
})
