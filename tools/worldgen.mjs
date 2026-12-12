import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const path = 'data/osm/mile-square.json.gz'
if (!existsSync(path) && existsSync('public/assets/manifest.json')) {
  const { map } = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'))
  mkdirSync('.cache', { recursive: true })
  writeFileSync('.cache/downtown.json', readFileSync('public/assets/' + map.file))
  console.log('Using pinned ODbL extract', map.file)
  process.exit(0)
}
if (!existsSync(path)) throw Error('Run npm run osm first')
const { elements, osm3s } = JSON.parse(gunzipSync(readFileSync(path)))
const origin = [39.768522, -86.158043]
const round = (v) => Math.round(v * 100) / 100
const project = (p) => [
  round((p.lon - origin[1]) * 111320 * Math.cos((origin[0] * Math.PI) / 180)),
  round((origin[0] - p.lat) * 111132),
]
const world = {
  version: 1,
  license: '© OpenStreetMap contributors (ODbL)',
  origin,
  snapshot: osm3s.timestamp_osm_base,
  roads: [],
  buildings: [],
}
const widths = {
  primary: 17,
  secondary: 14,
  tertiary: 12,
  residential: 9,
  unclassified: 9,
  living_street: 8,
  secondary_link: 7,
  primary_link: 7,
  busway: 6,
  service: 5,
}
for (const { id, type, tags: t, geometry } of elements) {
  if (type !== 'way' || !geometry || geometry.some((p) => !p)) continue
  const points = geometry
    .map(project)
    .filter(([x, z], i, a) => !i || x !== a[i - 1][0] || z !== a[i - 1][1])
  if (points.length < 2) continue
  if (
    t.highway in widths &&
    !t.tunnel &&
    !t.area &&
    (t.highway !== 'service' || (t.name && t.access !== 'private'))
  ) {
    const circle = t.name === 'Monument Circle'
    const lanes = parseInt(t.lanes) || Math.max(1, Math.round(widths[t.highway] / 4))
    const width = circle ? 14 : Math.max(widths[t.highway], Math.min(lanes * 3.45 + 2, 24))
    world.roads.push({
      id,
      name: t.name || '',
      lanes,
      oneway: t.oneway || 'no',
      speed: t.maxspeed || null,
      width,
      points,
    })
  }
  if (
    t.building &&
    points.length >= 4 &&
    t.building !== 'roof' &&
    t.building !== 'bridge' &&
    String(points[0]) === String(points.at(-1))
  ) {
    points.pop()
    const dist = Math.hypot(...points[0])
    let height = parseFloat(t.height)
    if (t.height?.includes("'"))
      height = height * 0.3048 + (parseFloat(t.height.split("'")[1]) || 0) * 0.0254
    height =
      height ||
      parseInt(t['building:levels']) * 3.7 ||
      ((dist < 350 ? 5 : 2) + (id % (dist < 350 ? 9 : 5))) * 3.6
    world.buildings.push({ id, height: round(Math.max(3, Math.min(225, height))), points })
  }
}
if (world.roads.length < 300 || world.buildings.length < 600) throw Error('Unexpectedly sparse district')
mkdirSync('.cache', { recursive: true })
writeFileSync('.cache/downtown.json', JSON.stringify(world))
console.log(world.snapshot, world.roads.length, 'roads', world.buildings.length, 'footprints')
