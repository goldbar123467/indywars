import sites from './sites.json' with { type: 'json' }

// Rings are unclosed [east, south] in metres. Keep buildings whole, owned by
// the tile containing the polygon centroid. Parks are pre-clipped to 400 m.
function geometry(ring) {
  let twiceArea = 0,
    cx = 0,
    cz = 0
  let [a, b] = ring.at(-1)
  for (const [x, z] of ring) {
    const cross = a * z - x * b
    twiceArea += cross
    cx += (a + x) * cross
    cz += (b + z) * cross
    a = x
    b = z
  }
  if (ring.length < 3 || !Number.isFinite(twiceArea) || !twiceArea) throw Error('Degenerate source ring')
  if (twiceArea < 0) ring.reverse()
  return [cx / (3 * twiceArea), cz / (3 * twiceArea), Math.abs(twiceArea) / 2]
}

function inside(x, z, ring) {
  let odd = false
  let [a, b] = ring.at(-1)
  for (const [u, v] of ring) {
    if (v > z !== b > z && x < u + ((a - u) * (z - v)) / (b - v)) odd = !odd
    a = u
    b = v
  }
  return odd
}

// A coarse spatial index avoids scanning every land-use polygon per building.
// Input is sorted in increasing area, so a school wins over a wider suburb.
function landUse(rows, size) {
  const cells = new Map()
  const cell = (value) => Math.floor(value / size)
  for (const feature of rows) {
    const x = feature[0].map((p) => cell(p[0]))
    const z = feature[0].map((p) => cell(p[1]))
    const maxX = Math.max(...x),
      minZ = Math.min(...z),
      maxZ = Math.max(...z)
    for (let i = Math.min(...x); i <= maxX; i++) {
      for (let j = minZ; j <= maxZ; j++) {
        const key = i + ',' + j
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(feature)
      }
    }
  }
  return (x, z) => {
    for (const [ring, holes, type] of cells.get(cell(x) + ',' + cell(z)) ?? []) {
      if (inside(x, z, ring) && !holes.some((hole) => inside(x, z, hole))) return type
    }
    return ''
  }
}

function inferKind(zone, area, height) {
  if (area < 48 || zone === 'garages') return 'garage'
  if (zone === 'farmyard' || zone === 'farmland') return 'barn'
  if (zone === 'place_of_worship') return 'church'
  if (zone && zone !== 'residential') return zone
  if (area < 365 && height < 9.5) return 'house'
  if (zone === 'residential') return 'apartments'
  return area > 1500 && height < 14 ? 'warehouse' : 'commercial'
}

function estimate(kind, area, x, z) {
  // Use stable location-based variation. No runtime random state.
  const seed = (Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(z), 19349663)) >>> 0
  switch (kind) {
    case 'garage':
    case 'garages':
    case 'shed':
    case 'hut':
      return 2.6
    case 'house':
    case 'detached':
    case 'bungalow':
    case 'residential':
    case 'terrace':
    case 'semidetached_house':
      return area > 105 && seed % 3 === 0 ? 6.1 : 3.4
    case 'apartments':
    case 'hospital':
    case 'hotel':
      return 3.2 * (2 + (seed % 3))
    case 'industrial':
    case 'warehouse':
      return area > 1400 ? 10.2 : 6.6
    case 'school':
    case 'church':
    case 'university':
      return 8.5
    default:
      return area < 65 ? 3 : 4.2 + (seed % 3) * 2
  }
}

function increment(counts, key) {
  counts[key] = (counts[key] ?? 0) + 1
}

export function partition({ region, rows }) {
  const tiles = new Map()
  const stats = {
    buildings: 0,
    excluded: 0,
    landmarksExcluded: 0,
    footprints: {},
    heights: {},
    inferredTypes: 0,
    greenPieces: 0,
    greenSquareMeters: {},
    perimeterVertices: 0,
    streetBearings: 0,
  }
  const tile = (x, z) => {
    const key = `metro_${Math.floor(x / region.tileSize)}_${Math.floor(z / region.tileSize)}`
    if (!tiles.has(key)) tiles.set(key, { buildings: [], parks: [] })
    return tiles.get(key)
  }
  const zoneAt = landUse(rows('landuse'), region.chunkSize)
  for (const [ring, height, type, origin, source, bearing] of rows('buildings')) {
    const [x, z, area] = geometry(ring)
    const contains = ([l, t, r, b]) => x >= l && z >= t && x <= r && z <= b
    if (region.exclude.some(contains)) {
      stats.excluded++
      continue
    }
    if (sites.some(contains)) {
      stats.landmarksExcluded++
      continue
    }
    let kind = type
    if (!kind || ['yes', 'unknown', 'building'].includes(kind)) {
      kind = inferKind(zoneAt(x, z), area, height)
      stats.inferredTypes++
    }
    const h = source === 'microsoft' ? Math.max(2.4, height) : height || estimate(kind, area, x, z)
    tile(x, z).buildings.push([ring, Math.round(h * 10) / 10, kind, bearing])
    stats.buildings++
    if (bearing != null) stats.streetBearings++
    stats.perimeterVertices += ring.length
    increment(stats.footprints, origin)
    increment(stats.heights, source)
  }
  for (const [ring, holes, kind] of rows('parks')) {
    const [x, z, area] = geometry(ring)
    let net = area
    for (const hole of holes) {
      net -= geometry(hole)[2]
      hole.reverse()
    }
    tile(x, z).parks.push([ring, holes, kind])
    stats.greenPieces++
    stats.greenSquareMeters[kind] = (stats.greenSquareMeters[kind] ?? 0) + net
  }
  for (const kind of Object.keys(stats.greenSquareMeters)) {
    stats.greenSquareMeters[kind] = Math.round(stats.greenSquareMeters[kind])
  }
  return { tiles, stats }
}
