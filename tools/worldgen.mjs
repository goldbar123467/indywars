import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {
  origin,
  project,
  inArea,
  districts,
  resident,
  indexTiles,
  speedway,
  rivers,
} from './world-layout.mjs'

// The higher-detail Mile Square query has alleys, parking, parks and paths absent
// from the outer extracts. Merge by OSM way id, keeping the local version first.
function countySources() {
  if (existsSync('data/osm/county/county.json.gz')) return ['county/county', 'county/controls']
  if (!existsSync('data/osm/county')) return []
  const files = new Set(readdirSync('data/osm/county'))
  const sources = []
  function include(key, depth = 0) {
    if (files.has(key + '.json.gz')) {
      sources.push('county/' + key)
      return true
    }
    return depth < 2 && include(key + 'a', depth + 1) && include(key + 'b', depth + 1)
  }
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) if (!include('roads-' + row + '-' + col)) return []
  if (files.has('controls.json.gz')) sources.push('county/controls')
  return sources
}
const county = countySources()
const sources = ['mile-square', 'core', 'speedway', 'ripple', 'lake', 'water', ...county]
const cachePath = '.cache/downtown.json'
mkdirSync('.cache', { recursive: true })
const rawPath = (key) => 'data/osm/' + key + '.json.gz'
if (sources.some((key) => !existsSync(rawPath(key))) || !county.length) {
  const manifest = 'public/assets/manifest.json'
  if (!existsSync(manifest))
    throw Error('Fetch Mile Square, district, water and county extracts before building')
  const { map } = JSON.parse(readFileSync(manifest, 'utf8'))
  const payload = readFileSync('public/assets/' + map.file)
  writeFileSync(cachePath, payload[0] === 31 && payload[1] === 139 ? gunzipSync(payload) : payload)
  console.log('Using pinned ODbL extract', map.file)
  process.exit(0)
}
const world = {
  version: 1,
  license: '© OpenStreetMap contributors (ODbL)',
  origin,
  snapshot: '',
  sources: {},
  roads: [],
  buildings: [],
  signals: [],
  stops: [],
  busStops: [],
  lamps: [],
  parking: [],
  potholes: [],
  parks: [],
  lots: [],
  trails: [],
  water: [],
  shoreline: [],
  islands: [],
  reservoir: [-13128, -9601, 1195, 3678],
  oval: [],
}
const round = (v) => Math.round(v * 100) / 100
const widths = {
  motorway: 14,
  motorway_link: 7,
  trunk: 15,
  trunk_link: 7,
  primary: 17,
  secondary: 14,
  tertiary: 12,
  residential: 9,
  unclassified: 9,
  living_street: 8,
  tertiary_link: 7,
  secondary_link: 7,
  primary_link: 7,
  busway: 6,
  service: 5,
}
const control = { traffic_signals: 'signals', stop: 'stops', bus_stop: 'busStops' }
const heightOverrides = new Map([
  [339985770, 20],
  [27258709, 39],
  [341313456, 29],
  [340480894, 17],
  [338986226, 214],
])
const omit = new Set([339773760, 340404008, 340008416, 235950214, 1036358494])
const clearPads = [
  [1350, 1570, 16],
  [-162, 153, 12],
  [390, 135, 14],
  [-590, -345, 10],
  [1530, 1820, 7],
  [-6830, -2848, 18],
]
const seen = new Set()
const buildings = []
const previous = (list, i) => list[(i + list.length - 1) % list.length]
function simplifyRing(points) {
  const result = points.filter(([x, z], i) => {
    const [a, b] = previous(points, i)
    const [c, d] = points[(i + 1) % points.length]
    return Math.abs((c - a) * (z - b) - (d - b) * (x - a)) > 0.55 * Math.hypot(c - a, d - b)
  })
  return result.length >= 3 ? result : points
}
function simplifyRoute(points, tolerance) {
  const output = [points[0]]
  function walk(i, j) {
    const [x, z] = points[i],
      [a, b] = points[j]
    const dx = a - x,
      dz = b - z,
      length = Math.hypot(dx, dz)
    let best = tolerance,
      index
    for (let k = i + 1; k < j; k++) {
      const u = points[k][0] - x,
        v = points[k][1] - z
      const d = length ? Math.abs(u * dz - v * dx) / length : Math.hypot(u, v)
      if (d > best) {
        best = d
        index = k
      }
    }
    if (index) {
      walk(i, index)
      walk(index, j)
    } else output.push(points[j])
  }
  walk(0, points.length - 1)
  return output
}
const junctions = new Set()
const roadNodes = new Set()
function road(id, t, points) {
  const type = t.highway,
    circle = t.name === 'Monument Circle'
  const lanes = Math.max(1, Math.min(6, parseInt(t.lanes) || Math.round(widths[type] / 4)))
  const width = circle ? 14 : round(Math.max(widths[type], Math.min(lanes * 3.45 + 2, 24)))
  const name = type.startsWith('motorway') ? t.ref || 'Inner Loop' : t.name || ''
  for (const point of points) {
    const key = point[0] * 10000000 + point[1]
    if (roadNodes.has(key)) junctions.add(key)
    roadNodes.add(key)
  }
  world.roads.push({
    id,
    name,
    class: type,
    lanes,
    oneway: t.oneway || (type.startsWith('motorway') ? 'yes' : 'no'),
    speed: t.maxspeed || null,
    width,
    points,
  })
}
let raceway
for (const key of sources) {
  const { elements, osm3s } = JSON.parse(gunzipSync(readFileSync(rawPath(key))))
  world.sources[key] = osm3s.timestamp_osm_base
  world.snapshot ||= osm3s.timestamp_osm_base
  if (key === 'water') rivers(world, elements, simplifyRoute)
  if (key === 'speedway') raceway = elements
  for (const { id, type, tags: t = {}, geometry, lat, lon } of elements) {
    if (type === 'node' && control[t.highway]) {
      const p = project({ lat, lon })
      if (inArea(p) && !seen.has('n' + id)) world[control[t.highway]].push(p)
      seen.add('n' + id)
      continue
    }
    if (type !== 'way' || !geometry || geometry.some((p) => !p) || seen.has(id)) continue
    let points = geometry
      .map(project)
      .filter(([x, z], i, a) => !i || x !== a[i - 1][0] || z !== a[i - 1][1])
    if (points.length < 2) continue
    const closed = String(points[0]) === String(points.at(-1))
    if (
      t.highway in widths &&
      t.tunnel !== 'culvert' &&
      !t.area &&
      (t.highway !== 'service' || (t.name && t.access !== 'private'))
    ) {
      // Preserve breaks where OSM ways leave the county frame and re-enter.
      let section = [],
        count = 0
      for (const p of [...points, null]) {
        if (p && inArea(p)) section.push(p)
        else {
          if (section.length >= 2) road(count++ ? -id : id, t, section)
          section = []
        }
      }
      if (count) seen.add(id)
      continue
    }
    if (key !== 'water' && !inArea(points[0], districts[key] || districts.core)) continue
    if (
      t.highway &&
      ['Indianapolis Cultural Trail', 'Monon Trail', 'Central Canal Towpath'].includes(t.name)
    ) {
      points = points.filter((p) => inArea(p))
      if (points.length >= 2)
        world.trails.push({ name: t.name.split(' ').at(-2), points: simplifyRoute(points, 0.55) })
      seen.add(id)
    } else if (closed && points.length >= 4) {
      points.pop()
      const ring = simplifyRing(points)
      if (
        t.building &&
        !omit.has(id) &&
        !['roof', 'bridge', 'carport', 'shed', 'garage', 'garages'].includes(t.building)
      ) {
        let area = 0,
          x = 0,
          z = 0
        ring.forEach(([a, b], i) => {
          const [c, d] = previous(ring, i)
          area += (c * b - a * d) / 2
          x += a
          z += b
        })
        area = Math.abs(area)
        x /= ring.length
        z /= ring.length
        if (area < 16 || (key === 'speedway' && x > -6990 && x < -6125 && z < -2140 && z > -3750))
          continue
        const downtown = Math.abs(x) < 1130 && Math.abs(z) < 1090
        const near =
          downtown ||
          (Math.abs(x + z) < 170 && x > 0) ||
          (Math.abs(x * 1.14 - z) < 145 && x > 0) ||
          Math.hypot(x - 1287, z + 11245) < 420 ||
          Math.hypot(x + 7060, z + 2820) < 780

        const radius = Math.sqrt(area) / 2
        if (clearPads.some(([u, v, r]) => Math.hypot(x - u, z - v) < r + Math.min(radius, 12))) continue
        let height = parseFloat(t.height)
        if (t.height?.includes("'"))
          height = height * 0.3048 + (parseFloat(t.height.split("'")[1]) || 0) * 0.0254
        const house =
          !downtown &&
          (['house', 'residential', 'detached', 'bungalow'].includes(t.building) || area < 240)
        height =
          heightOverrides.get(id) ||
          height ||
          parseInt(t['building:levels']) * 3.7 ||
          (house ? 4.5 + (id % 4) : (Math.hypot(x, z) < 350 ? 5 + (id % 9) : 2 + (id % 4)) * 3.6)
        const record = { id, height: round(Math.max(3, Math.min(225, height))), points: ring }
        if (house) record.house = true
        if (
          (!near && area < 500) ||
          key === 'lake' ||
          (key === 'speedway' && x < -7300) ||
          (key === 'ripple' && Math.abs(z + 11245) > 420)
        )
          record.streamed = true
        buildings.push(record)
        seen.add(id)
      } else if (key === 'mile-square' && t.leisure === 'park' && ring.length < 100) {
        world.parks.push(ring)
      } else if (key === 'mile-square' && t.amenity === 'parking' && ring.length < 60) {
        world.lots.push(ring)
      }
    }
  }
}
// Preserve all shared junctions. Simplifying each complete OSM way in
// isolation would erase the connections at many suburban T-intersections.
for (const road of world.roads) {
  const p = road.points,
    output = [p[0]]
  const tolerance = road.name === 'Monument Circle' ? 0.06 : resident(p[0]) ? 0.33 : 0.65
  let start = 0
  for (let i = 1; i < p.length; i++) {
    if (i !== p.length - 1 && !junctions.has(p[i][0] * 10000000 + p[i][1])) continue
    output.push(...simplifyRoute(p.slice(start, i + 1), tolerance).slice(1))
    start = i
  }
  road.points = output
}
speedway(world, raceway)
world.buildings = buildings
indexTiles(world)

// Sample the curbside detail and gameplay anchors from the same centerlines
// used by traffic. Quantizing them to decimeters reduces the startup map size.
for (const { points, width, id, name, class: kind } of world.roads) {
  if (!resident(points[0])) continue
  if (name === 'Monument Circle' || kind === 'raceway' || kind === 'track') continue
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      dx = points[i][0] - x,
      dz = points[i][1] - z
    const d = Math.hypot(dx, dz)
    if (d < 34) continue
    const pos = (u, r) => [
      Math.round(10 * (x + (u * dx - r * dz) / d)) / 10,
      Math.round(10 * (z + (u * dz + r * dx) / d)) / 10,
    ]
    const highway = kind.startsWith('motorway')
    const near =
      Math.hypot(x, z) < 800 ||
      name.includes('Virginia Avenue') ||
      name.includes('Massachusetts') ||
      Math.hypot(x - 1287, z + 11245) < 400
    const gap = highway ? 105 : near ? 39 : 80
    for (let u = 17, count = 0; u < d - 10; u += gap, count++) {
      const side = (count + i + id) % 2 ? 1 : -1
      if (near || d > 59) world.lamps.push(pos(u, side * (width / 2 + 1.2)))
      if (!highway && d > 49 && (count + i + id) % 3 === 0)
        world.parking.push(pos(u, -side * (width / 2 - 1.25)))
    }
    if (!highway && (id + i) % 13 === 0)
      world.potholes.push(pos(d * 0.57, ((i % 2 ? 1 : -1) * width) / 4))
  }
}
world.potholes.push([-2, 235], [4, -147], [537, -498], [1281, 1482])
if (world.roads.length < 1200 || world.buildings.length < 1300) throw Error('Unexpectedly sparse city')
writeFileSync(cachePath, JSON.stringify(world))
console.log(
  world.snapshot,
  world.roads.length,
  'roads',
  world.buildings.length,
  'footprints',
  world.lamps.length,
  'lamps',
  world.tiles.length,
  'tiles',
)
