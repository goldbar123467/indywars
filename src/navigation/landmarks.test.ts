import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { at } from '../gameplay/locations'
import { Network, Router } from '../world/graph'
import { landmarks } from './landmarks'

test('each landmark belongs to the right streamed tile, including both campus buildings', () => {
  const index: { tiles: { key: string; bounds: number[] }[] } = JSON.parse(
    readFileSync('public/sites/index.json', 'utf8'),
  )
  const members = Object.fromEntries(
    index.tiles.map(({ key, bounds: [west, north, east, south] }) => [
      key,
      landmarks
        .filter(({ x, z }) => x >= west && x <= east && z >= north && z <= south)
        .map(({ id }) => id)
        .sort(),
    ]),
  )
  expect(members).toMatchObject({
    site_airport: ['airport'],
    site_campus: ['fieldhouse', 'observatory'],
    site_fairgrounds: ['fairgrounds'],
    site_gallery: ['museum'],
    site_garfield: ['gardens'],
  })
})

test('county roads connect the Circle to each approach in both directions', () => {
  const { map } = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'))
  const data = gunzipSync(readFileSync('public/assets/' + map.file))
  const net = new Network(JSON.parse(data.toString()))
  const router = new Router(net.routingData())
  const circle = net.snap(at('circle'))
  for (const pin of landmarks) {
    const end = net.snap(pin)
    expect(router.route(circle, end).at(-1), pin.name).toEqual({ x: pin.x, z: pin.z })
    expect(router.route(end, circle).at(-1), pin.name).toEqual(at('circle'))
  }
})
