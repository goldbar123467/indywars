import { inArea } from '../world-layout.mjs'

// Named commercial corridors constrain placement. Actual facade normals, widths
// and setbacks come from the wall and road geometry, never the district boxes.
const districts = [
  ['mass', 20, [300, -1730, 1860, -275], /^Massachusetts Avenue$/],
  ['fountain', 20, [460, 470, 1990, 2100], /^(Virginia Avenue|Prospect Street|Shelby Street)$/],
  [
    'ripple',
    18,
    [750, -11600, 2110, -10950],
    /^(Broad Ripple|Guilford|Winthrop|North College) Avenue$|^East Westfield Boulevard$/,
  ],
  ['speedway', 10, [-7290, -2400, -6890, -1380], /^(Main Street|West 16th Street)$/],
  [
    'center',
    32,
    [-760, -840, 925, 735],
    / (Market|Washington|Meridian|Pennsylvania|Illinois|Delaware|Ohio|Georgia|South|New York|Maryland) Street$/,
  ],
]
const norm = Math.hypot
const round = (x) => Math.round(x * 1000) / 1000
const cross = ([x, z], [u, v]) => x * v - z * u
const sub = ([x, z], [u, v]) => [x - u, z - v]
const move = ([x, z], [u, v], t) => [x + u * t, z + v * t]

function footprint({ points, id, house, height }) {
  // Match common.polygon()'s CCW Blender xy ring, here with south-positive z.
  const area = points.reduce((sum, p, i) => sum + cross(p, points[(i + 1) % points.length]), 0)
  const ring = area > 0 ? points.slice().reverse() : points
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1])
  const bounds = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
  const walls = ring.map((p, edge) => {
    const v = sub(ring[(edge + 1) % ring.length], p)
    const len = norm(...v)
    const tangent = v.map((a) => a / len)
    const normal = [-tangent[1], tangent[0]]
    return { id, edge, p, v, len, tangent, normal, mid: move(p, v, 0.5) }
  })
  return { id, house, height, bounds, walls }
}

function hit(p, n, { p: a, v }) {
  const det = cross(n, v)
  if (Math.abs(det) < 1e-7) return Infinity
  const offset = sub(a, p)
  const t = cross(offset, n) / det
  return t < 0 || t > 1 ? Infinity : cross(offset, v) / det
}

function blocked(p, n, limit, buildings) {
  const q = move(p, n, limit)
  for (const {
    bounds: [x, z, u, v],
    walls,
  } of buildings) {
    if (
      Math.min(p[0], q[0]) > u ||
      Math.max(p[0], q[0]) < x ||
      Math.min(p[1], q[1]) > v ||
      Math.max(p[1], q[1]) < z
    )
      continue
    // Also reject an approach starting inside an overlapping footprint.
    let inside = false
    for (const wall of walls) {
      const distance = hit(p, n, wall)
      if (distance >= 0 && distance <= limit) return true
      const [a, b] = wall.p,
        [dx, dz] = wall.v
      if (b > p[1] !== b + dz > p[1] && a + (dx * (p[1] - b)) / dz > p[0]) inside = !inside
    }
    if (inside) return true
  }
  return false
}

function fit(wall, roads, buildings) {
  const { mid, normal, tangent, len } = wall
  if (len < 8.4 || len > 65) return
  let best = Infinity
  for (const road of roads) {
    if (!inArea(mid, road.bounds)) continue
    const distance = hit(mid, normal, road)
    const sidewalk = distance - road.width / 2
    const alignment = Math.abs(cross(normal, road.v)) / road.length
    if (sidewalk < 2.7 || sidewalk > 12.5 || alignment < 0.972) continue
    const width = Math.min(15.6, round(len - 0.86))
    const variation = Math.abs(cross(tangent, road.v)) / road.length
    if (sidewalk - (variation * width) / 2 < 1.8) continue
    const score = Math.abs(sidewalk - 5.5) + 35 * (1 - alignment) + 0.08 * Math.abs(len - 13)
    if (score >= best) continue
    if (
      [-0.48, -0.24, 0, 0.24, 0.48].some((k) =>
        blocked(move(move(mid, tangent, k * width), normal, 0.045), normal, sidewalk, buildings),
      )
    )
      continue
    best = score
  }
  return best < Infinity ? best : undefined
}

function streetSegments(roads, bounds, street) {
  const result = []
  const [x, z, u, v] = bounds
  for (const road of roads) {
    if (!street.test(road.name) || road.class === 'service') continue
    for (let i = 1; i < road.points.length; i++) {
      const [a, b] = road.points[i - 1],
        [c, d] = road.points[i]
      const box = [Math.min(a, c) - 30, Math.min(b, d) - 30, Math.max(a, c) + 30, Math.max(b, d) + 30]
      if (box[2] < x || box[3] < z || box[0] > u || box[1] > v) continue
      const length = norm(c - a, d - b)
      if (length > 0)
        result.push({ p: [a, b], v: [c - a, d - b], length, width: road.width, bounds: box })
    }
  }
  return result
}

export function place(map, entrances) {
  const blocks = map.buildings.map(footprint)
  const shops = entrances.slice()
  const fronts = []
  const wallYaw = {}
  const taken = new Set()
  function reserve({ id, edge }) {
    taken.add(id)
    fronts.push([id, edge])
  }
  function add({ normal: [nx, nz] }, [x, z], width, brand, id) {
    const { kind, name } = entrances[brand]
    shops.push({
      id,
      kind,
      name,
      x: round(x),
      z: round(z),
      yaw: Math.atan2(nx, nz),
      width: round(width),
    })
  }

  // Remaining retail frontage between the Circle, Court Street, and Washington.
  // Small corner returns under 6m are left for trim and the building's own windows.
  for (const [i, id, gaps] of [
    [0, 340403989, [[75, 83.82, 2]]],
    [1, 340965662, [[75.4, 87.32, 3]]],
    [
      2,
      340965664,
      [
        [107, 114.82, 0],
        [129.18, 141, 1],
      ],
    ],
    [
      3,
      340403990,
      [
        [107, 117.82, 1],
        [134.18, 141, 2],
      ],
    ],
  ]) {
    const { x, z, yaw } = entrances[i]
    const wall = blocks
      .find((b) => b.id === id)
      ?.walls.find(({ p, tangent, len, normal }) => {
        const along = cross(sub([x, z], p), normal)
        return (
          along > 0 &&
          along < len &&
          Math.abs(cross(sub([x, z], p), tangent)) < 0.065 &&
          Math.abs(yaw - Math.atan2(...normal)) < 0.08
        )
      })
    if (!wall) throw Error('Meridian wall missing for ' + entrances[i].id)
    wallYaw[entrances[i].id] = Math.atan2(...wall.normal)
    reserve(wall)
    for (const [low, high, brand] of gaps) {
      const t = ((low + high) / 2 - wall.p[1]) / wall.v[1]
      add(
        wall,
        move(wall.p, wall.v, t),
        (high - low) / Math.abs(wall.tangent[1]),
        brand,
        'meridian-' + id + '-' + Math.floor(low),
      )
    }
  }
  for (const [key, quota, bounds, street] of districts) {
    const segments = streetSegments(map.roads, bounds, street)
    const candidates = []
    for (const block of blocks) {
      if (block.house || block.height < 5 || block.height > 41 || taken.has(block.id)) continue
      for (const wall of block.walls) {
        const [x, z] = wall.mid
        if (!inArea(wall.mid, bounds) || norm(x, z) < 88) continue
        if (
          norm(x + 391, z + 15) < 95 ||
          norm(x - 219, z - 497) < 95 ||
          norm(x - 390, z - 101) < 45 ||
          norm(x - 1324, z - 1574) < 32 ||
          norm(x - 1530, z - 1820) < 24
        )
          continue
        const score = fit(wall, segments, blocks)
        if (score !== undefined) candidates.push({ wall, score })
      }
    }
    candidates.sort((a, b) => a.score - b.score || a.wall.id - b.wall.id)
    let count = 0
    for (const { wall } of candidates) {
      if (count >= quota) break
      if (taken.has(wall.id)) continue
      const [x, z] = wall.mid
      const distance = (s) => norm(s.x - x, s.z - z)
      if (shops.some((s) => distance(s) < 24)) continue
      // Prefer the brand furthest from another branch, rotating exact ties.
      const gaps = entrances.map(({ kind }) =>
        Math.min(500, ...shops.filter((s) => s.kind === kind).map(distance)),
      )
      const brand = (count + wall.id) % 4
      const choice = gaps[brand] === Math.max(...gaps) ? brand : gaps.indexOf(Math.max(...gaps))
      reserve(wall)
      add(wall, wall.mid, Math.min(15.6, wall.len - 0.86), choice, key + '-' + wall.id)
      count++
    }
    console.log(key, count, 'shops on', candidates.length, 'eligible fronts')
  }
  return { shops, fronts, wallYaw }
}
