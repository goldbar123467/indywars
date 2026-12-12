// South-positive metres around Monument Circle. Every extract uses this frame.
export const origin = [39.768522, -86.158043]
const scale = 111320 * Math.cos((origin[0] * Math.PI) / 180)
const q = (v) => Math.round(v * 100) / 100
export const project = (p) => [q((p.lon - origin[1]) * scale), q((origin[0] - p.lat) * 111132)]
export const cityBounds = [-15570, -17946, 18660, 15400]
export const inArea = ([x, z], [w, n, e, s] = cityBounds) => x >= w && x <= e && z >= n && z <= s
export const districts = {
  core: [-2080, -2040, 2190, 2190],
  speedway: [-8040, -4610, -5460, -1380],
  ripple: [345, -12280, 2320, -10150],
  lake: [-14040, -13520, -10070, -7930],
}
export const resident = (p) => Object.values(districts).some((area) => inArea(p, area))
const highDetail = {
  center: [-530, -2040, 480, 530],
  east: [0, -2040, 2190, 2190],
  west: [-2080, -2040, 0, 2190],
  speedway: districts.speedway,
  ripple: districts.ripple,
  lake: [-14350, -13520, -10070, -5920],
}

export function indexTiles(world) {
  world.tiles = Object.entries(highDetail).map(([name, bounds]) => ({ key: 'detail_' + name, bounds }))
  const bounds = new Map()
  function include(obj) {
    const [px, pz] = obj.points[0]
    const key = 'detail_' + Math.floor((px + 20000) / 4000) + '_' + Math.floor((pz + 20000) / 4000)
    obj.tile = key
    if (!bounds.has(key)) bounds.set(key, [px, pz, px, pz])
    const rect = bounds.get(key)
    for (const [x, z] of obj.points) {
      rect[0] = Math.floor(Math.min(rect[0], x))
      rect[1] = Math.floor(Math.min(rect[1], z))
      rect[2] = Math.ceil(Math.max(rect[2], x))
      rect[3] = Math.ceil(Math.max(rect[3], z))
    }
  }
  for (const road of world.roads) if (!resident(road.points[0])) include(road)
  for (const building of world.buildings)
    if (building.streamed) {
      delete building.streamed
      include(building)
    }
  for (const [key, rect] of bounds) world.tiles.push({ key, bounds: rect })
}

export function speedway(world, elements) {
  // Trace the signed main oval from the OSM start/finish node. Auxiliary
  // circuits and the paddock are distinct routable paths.
  const main = [
    588780349, 51308226, 588780333, 588780334, 588780335, 588780332, 588780343, 588780345, 588780347,
    588780351,
  ]
  const paths = new Map(
    elements.filter((e) => e.tags?.highway === 'raceway').map((e) => [e.id, e.geometry.map(project)]),
  )
  for (const id of main) {
    const path = paths.get(id)
    if (!path) throw Error('Missing oval section ' + id)
    if (world.oval.length && String(world.oval.at(-1)) !== String(path[0]))
      throw Error('Disconnected oval section ' + id)
    world.oval.push(...path.slice(world.oval.length ? 1 : 0))
  }
  function link(id, name, points, width, lanes, kind = 'raceway') {
    world.roads.push({
      id,
      name,
      class: kind,
      lanes,
      oneway: kind === 'raceway' ? 'yes' : 'no',
      speed: null,
      width,
      points,
    })
  }
  link(-101, 'The Oval', world.oval, 22, 3)
  for (const id of [
    588780266, 1176980819, 1176980820, 588780264, 588780328, 588780327, 588780338, 588780337, 588780287,
    317832611,
  ]) {
    if (paths.has(id)) link(id, 'Pit Row', paths.get(id), 7, 2)
  }
  // Public road to paddock underpass flattened onto the collision plane.
  let best = Infinity,
    entrance
  for (const road of world.roads) {
    if (road.name !== 'West 16th Street') continue
    for (const p of road.points) {
      const d = Math.hypot(p[0] + 6490, p[1] + 2100)
      if (d < best) {
        best = d
        entrance = p
      }
    }
  }
  const gate = entrance ?? [-6490, -2100]
  const pits = paths.get(588780264)[0]
  link(
    -102,
    'Paddock Drive',
    [gate, [-6520, -2228], [-6590, -2340], [-6690, -2410], [-6815, -2555], [-6830, -2848], pits],
    11,
    2,
    'secondary',
  )
}

export function rivers(world, elements, simplify) {
  for (const e of elements) {
    if (e.id === 10417283 && e.type === 'relation') {
      for (const m of e.members) {
        if (m.role === 'outer') world.shoreline = simplify(m.geometry.map(project), 1.4)
        if (m.role === 'inner') world.islands.push(simplify(m.geometry.map(project), 0.85))
      }
      continue
    }
    const { name, waterway, tunnel } = e.tags || {}
    if (!e.geometry || !waterway || tunnel === 'yes' || !name) continue
    const width =
      name === 'White River'
        ? 114
        : name === 'Fall Creek'
          ? 33
          : name === 'Eagle Creek'
            ? 28
            : waterway === 'canal'
              ? 20
              : 11
    const points = e.geometry.map(project).filter((p) => inArea(p))
    if (points.length >= 2)
      world.water.push({ name, width, points: simplify(points, width >= 100 ? 3 : 0.9) })
  }
  if (!world.shoreline.length) throw Error('Missing Eagle Creek Reservoir relation')
}
