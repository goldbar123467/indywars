import type R from '@dimforge/rapier3d-compat'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import manifest from '../../public/assets/manifest.json'
import { EventsBus } from '../core/events'
import { Heat } from '../gameplay/heat'
import { at } from '../gameplay/locations'
import type { MapData } from '../world/assets'
import { along, dist, Network, towards } from '../world/graph'
import { Population } from '../world/traffic'
import { StreetSpace } from './clearance'
import { fillSidewalks } from './footfall'

function population(net: Network) {
  const world = { intersectionWithShape: () => null } as unknown as R.World
  const pop = new Population(net, world, {}, new Heat(), new EventsBus())
  pop.visible = () => true
  return pop
}

const center = { x: 2000, z: 1000, yaw: 0 }
function street() {
  const road = { class: 'residential', id: 1, lanes: 2, name: '', speed: null, oneway: 'yes', width: 10 }
  return population(
    new Network({
      roads: [
        {
          ...road,
          points: [
            [2000, 1120],
            [2000, 870],
          ],
        },
        {
          ...road,
          id: 2,
          class: 'motorway_link',
          points: [
            [1940, 948],
            [2060, 948],
          ],
        },
        {
          ...road,
          id: 3,
          class: 'raceway',
          points: [
            [2020, 1120],
            [2020, 870],
          ],
        },
      ],
    } as MapData),
  )
}

it('seeds both directions of one-way sidewalks and keeps the ramp and raceway clear', () => {
  const pop = street()
  fillSidewalks(pop, center, center, pop.net.edges, 28)
  const walkers = [...pop.people]
  expect(walkers).toHaveLength(28)
  expect(walkers.filter(({ p }) => p.z < 1000).length).toBeGreaterThan(18)
  expect(walkers.some(({ p }) => Math.cos(p.yaw) > 0)).toBe(true)
  expect(walkers.some(({ p }) => Math.cos(p.yaw) < 0)).toBe(true)
  for (const { p, edge } of walkers) {
    expect(edge.road.id).toBe(1)
    expect(Math.abs(p.z - 948)).toBeGreaterThan(5.5)
  }
})

it('favors shop entrances and respects a wall between the road and the sidewalk', () => {
  const shop = { x: 2010, z: 973, yaw: -Math.PI / 2 }
  const pop = street()
  pop.shops = () => [shop]
  fillSidewalks(pop, center, center, pop.net.edges, 8)
  expect([...pop.people].filter(({ p }) => dist(p, shop) < 17 && p.x > 2000).length).toBeGreaterThan(3)
  pop.people.rows.clear()
  pop.visible = (a, b) => !(a.x < 2005 && b.x > 2005)
  fillSidewalks(pop, center, center, pop.net.edges, 8)
  expect(pop.people.rows.size).toBe(8)
  expect([...pop.people].every(({ p }) => p.x < 2000)).toBe(true)
})

it('refills without adding walkers in the immediate view or on top of other people', () => {
  const pop = street()
  pop.tickNo = 24
  fillSidewalks(pop, center, center, pop.net.edges, 14)
  fillSidewalks(pop, center, center, pop.net.edges, 28)
  expect(pop.people.rows.size).toBe(28)
  for (const a of pop.people) {
    if (a.p.z < center.z) expect(dist(a.p, center)).toBeGreaterThanOrEqual(45)
    for (const b of pop.people) if (a !== b) expect(dist(a.p, b.p)).toBeGreaterThanOrEqual(2.1)
  }
})

it('uses actual sidewalks near destinations in the packaged district and suburbs', () => {
  const map = JSON.parse(
    gunzipSync(readFileSync('public/assets/' + manifest.map.file)).toString(),
  ) as MapData
  const pop = population(new Network(map))
  const space = new StreetSpace(map)
  pop.space = space
  pop.visible = (a, b) => {
    const steps = Math.ceil(dist(a, b) * 2)
    for (let i = 1; i < steps; i++) if (space.blocked(towards(a, b, i / steps))) return false
    return true
  }
  for (const key of [
    'market',
    'steps',
    'mass',
    'ripple',
    'garage',
    'tower',
    'north',
    'state',
    'speedway',
    'pit',
  ] as const) {
    const pose = pop.net.closest(at(key)).p
    const local = pop.net.near(pose, 225)
    pop.clear()
    fillSidewalks(pop, pose, pose, local, 80)
    const walkers = [...pop.people]
    const inView = walkers.filter(({ p }) => {
      const forward = (pose.z - p.z) * Math.cos(pose.yaw) + (pose.x - p.x) * Math.sin(pose.yaw)
      return forward > dist(pose, p) * 0.55 && pop.visible(pose, p)
    })
    expect(inView.length, key).toBeGreaterThanOrEqual(10)
    expect(walkers.length, key).toBeGreaterThanOrEqual(28)
    for (const { p, edge, s, side } of walkers) {
      expect(pop.space.blocked(p)).toBe(false)
      expect(dist(p, along(edge, s, 0, side))).toBeLessThan(0.36)
      expect(Math.abs(p.x) < 16 && p.z > 74 && p.z < 141).toBe(false)
    }
  }
}, 15000)
