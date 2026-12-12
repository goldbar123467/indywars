// Metric game coordinates, east and south positive. District crops share no
// interior area. These cuts compress the drive between the retained OSM grids.
const q = (v) => Math.round(v * 100) / 100
const ovalDistance = (x, z) => Math.hypot(x + 3000, Math.max(0, Math.abs(z) - 440))
export function relocate(key, [x, z]) {
  if (key === 'speedway')
    return x >= -4490 && x < -2080 && z >= -1480 && z <= 1700 && ovalDistance(x, z) > 393
  if (key === 'ripple') return x >= -550 && x <= 1650 && z < -2040 && z >= -4090
  if (key === 'lake')
    return (
      x >= -4490 &&
      x < -2080 &&
      z < -1480 &&
      z >= -4470 &&
      Math.hypot((x + 3800) / 490, (z + 2500) / 890) > 1
    )
  return x >= -2080 && x <= 2190 && z >= -2040 && z <= 2190
}

export function createWater() {
  return [
    {
      name: 'Central Canal',
      width: 20,
      points: [
        [-713, -1504],
        [-588, -1048],
        [-615, -163],
        [-657, -100],
        [-821, -100],
        [-912, -80],
        [-1059, -85],
        [-1060, 42],
        [-1080, 105],
        [-1177, 83],
        [-1390, 97],
      ],
    },
    {
      name: 'Ripple Canal',
      width: 18,
      points: [
        [-390, -2260],
        [-217, -2590],
        [8, -2800],
        [318, -3072],
        [530, -3180],
        [657, -3200],
        [715, -3270],
      ],
    },
    {
      name: 'White River',
      width: 114,
      points: [
        [3050, -5200],
        [2440, -4050],
        [1660, -3640],
        [1180, -3580],
        [808, -3380],
        [682, -3242],
        [125, -3302],
        [-660, -3010],
        [-1280, -2500],
        [-1770, -1920],
        [-1820, -1720],
        [-1730, -1420],
        [-1430, -1020],
        [-1345, -578],
        [-1400, -245],
        [-1380, 84],
        [-1340, 198],
        [-1315, 486],
        [-1350, 670],
        [-1345, 1108],
        [-1310, 1370],
        [-1396, 1880],
        [-1430, 2190],
        [-1800, 2810],
        [-2310, 3610],
        [-2390, 4200],
        [-1910, 5220],
      ],
    },
  ]
}

export function makeOval() {
  // 1760 m of straights plus a full 360 m radius circle gives 4.02 km.
  const points = [[-3360, 0]]
  for (const side of [1, -1]) {
    for (let i = 0; i <= 52; i++) {
      const angle = (Math.PI * i) / 52
      points.push([q(-3000 - side * 360 * Math.cos(angle)), q(side * (440 + 360 * Math.sin(angle)))])
    }
    points.push([-3000 + side * 360, 0])
  }
  return points
}

function nearest(roads, x, z, prefer) {
  let result,
    best = Infinity
  for (const road of roads) {
    if (road.id < 0) continue
    const penalty = prefer && !road.name.includes(prefer) ? 180 : 0
    for (const p of road.points) {
      const distance = Math.hypot(p[0] - x, p[1] - z) + penalty
      if (distance < best) {
        best = distance
        result = p
      }
    }
  }
  return result
}

export function corridors(world) {
  const join = (x, z, prefer) => nearest(world.roads, x, z, prefer)
  let id = -100
  function link(name, points, kind = 'primary', width = 16, lanes = 4) {
    const speed = kind === 'motorway' ? '65 mph' : kind === 'track' ? '20 mph' : '35 mph'
    const path = [points[0]]
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [a, b] = points[i]
      const n = Math.ceil(Math.hypot(a - x, b - z) / 160)
      for (let j = 1; j <= n; j++) path.push([q(x + ((a - x) * j) / n), q(z + ((b - z) * j) / n)])
    }
    world.roads.push({
      id: id--,
      name,
      class: kind,
      lanes,
      oneway: kind === 'raceway' ? 'yes' : 'no',
      speed,
      width,
      points: path,
    })
  }
  const belt = [
    [-4650, -2500],
    [-4650, -3930],
    [-4610, -4140],
    [-4490, -4390],
    [-4270, -4570],
    [-3990, -4650],
    [60, -4650],
    [2940, -4650],
    [4060, -4650],
    [4280, -4600],
    [4490, -4460],
    [4610, -4240],
    [4650, -3970],
    [4650, 170],
    [4650, 1860],
    [4650, 4050],
    [4590, 4300],
    [4450, 4510],
    [4260, 4610],
    [3970, 4650],
    [2120, 4650],
    [-90, 4650],
    [-3350, 4650],
    [-4010, 4650],
    [-4270, 4590],
    [-4470, 4450],
    [-4610, 4240],
    [-4650, 3960],
    [-4650, 250],
    [-4650, -2500],
  ]
  link('I-465', belt, 'motorway', 26, 6)
  link('North Meridian Street', [
    join(58, -1960, 'North Meridian'),
    join(78, -2150, 'Kessler'),
    join(55, -2850, 'Meridian'),
    join(58, -3790, 'Meridian'),
    [60, -4650],
  ])
  link('South Meridian Street', [join(-60, 2100, 'Meridian'), [-90, 3190], [-90, 4650]])
  link('East Washington Street', [join(2080, 170, 'Washington'), [2730, 177], [3440, 155], [4650, 170]])
  const entrance = join(-2110, 410, 'West 18th')
  link('West Washington Street', [
    join(-2010, 330, 'Washington'),
    entrance,
    [-2410, 410],
    [-2620, 324],
    [-2920, 300],
    [-3275, 300],
    [-3460, 250],
    join(-4250, 250, 'West 20th'),
    [-4650, 250],
  ])
  link(
    'Pit Row',
    [
      [-3275, 300],
      [-3275, 110],
      [-3275, -325],
      [-3190, -452],
      [-3000, -503],
      [-2880, -420],
      [-2830, 100],
      [-2920, 300],
    ],
    'secondary',
    13,
    2,
  )
  link(
    'Brickyard Access',
    [[-3275, 110], [-3360, 0], [-3450, -110], join(-3510, 30, '21st')],
    'secondary',
    11,
    2,
  )
  link('The Oval', world.oval, 'raceway', 30, 3)
  const parkEntrance = [-3300, -2500]
  link('Marion Parkway', [
    join(-3480, -1350, 'Georgetown'),
    [-3480, -1550],
    [-3295, -1860],
    [-3230, -2250],
    parkEntrance,
    [-3160, -3000],
    join(-3250, -4040, '71st'),
    [-3150, -4650],
  ])
  link('Eagle Creek Road', [
    parkEntrance,
    [-3110, -2620],
    join(-2350, -2650),
    [-1670, -2860],
    join(-312, -3040),
    join(545, -2978, 'Broad Ripple'),
  ])
  link(
    'Creek Trail',
    [
      parkEntrance,
      [-3320, -2670],
      [-3410, -3060],
      [-3570, -3300],
      [-3820, -3400],
      [-4140, -3250],
      [-4300, -2760],
      [-4360, -2500],
      [-4300, -2070],
      [-4120, -1790],
      [-3830, -1610],
      [-3640, -1650],
      [-3480, -1880],
      [-3360, -2050],
      [-3290, -2300],
      parkEntrance,
    ],
    'track',
    6,
    2,
  )
  link(
    'Forest Service Lane',
    [
      [-4650, -2500],
      [-4360, -2500],
    ],
    'track',
    7,
    2,
  )
  link('Riverside Drive', [join(-1880, -1740), [-2110, -1900], join(-2350, -2650)])
  link('West Morris Street', [
    join(-1900, 1917, 'Morris'),
    [-2420, 1914],
    [-3020, 1810],
    join(-3460, 1350, 'Main'),
    [-3360, 2650],
    [-3350, 4650],
  ])
  link('I-65', [join(1340, 1950, 'I 65'), [1540, 2470], [1780, 3470], [2120, 4650]], 'motorway', 22, 6)
  link(
    'I-70',
    [join(2090, -1470, 'I 70'), [2680, -1390], [3160, -1160], [3650, -700], [4000, 200], [4650, 1860]],
    'motorway',
    22,
    6,
  )
  link('East 62nd Street', [
    join(1470, -2890, 'Broad Ripple'),
    [2260, -2850],
    [2770, -3020],
    [2940, -4650],
  ])
  world.trails.push({
    name: 'Monon',
    points: [
      [1535, -1755],
      [1536, -1970],
      [1090, -2130],
      [739, -2350],
      [739, -2519],
    ],
  })
}

function distance(x, z, points) {
  let best = Infinity
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      u = points[i][0] - a,
      v = points[i][1] - b
    const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
    const d = (x - a - u * t) ** 2 + (z - b - v * t) ** 2
    if (d < best) best = d
  }
  return Math.sqrt(best)
}
let clearances
export function waterDistance(world, x, z) {
  // Enforce clear ground for the compressed links as well as the riverbeds.
  clearances ??= [...world.water, ...world.roads.filter((road) => road.id < 0 && road.id > -1000)].map(
    (road) => {
      const xx = road.points.map((p) => p[0]),
        zz = road.points.map((p) => p[1])
      const pad = road.width / 2 + 12
      return {
        road,
        left: Math.min(...xx) - pad,
        right: Math.max(...xx) + pad,
        top: Math.min(...zz) - pad,
        bottom: Math.max(...zz) + pad,
      }
    },
  )
  let best = Infinity
  for (const { road, left, right, top, bottom } of clearances) {
    if (x >= left && x <= right && z >= top && z <= bottom)
      best = Math.min(best, distance(x, z, road.points) - road.width / 2)
  }
  return best
}
