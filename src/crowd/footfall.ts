import type { Pose } from '../gameplay/drive'
import { at } from '../gameplay/locations'
import { along, shift, type Edge, type Point } from '../world/graph'
import type { Population } from '../world/traffic'
import { reverse, walkable } from './sidewalks'

type Front = Point & { yaw?: number }
type Candidate = { p: Pose; edge: Edge; s: number; side: number; score: number; inView: boolean }
const destinations = [
  at('circle'),
  at('market'),
  at('library'),
  at('rail'),
  at('hoops'),
  at('stadium'),
  at('steps'),
  at('mass'),
  at('canal'),
  at('ripple'),
  at('monon'),
  at('hospital'),
]
const distance2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2

function nearEntrance(p: Point, fronts: Front[]) {
  for (const front of fronts) {
    const dx = p.x - front.x,
      dz = p.z - front.z
    if (dx * dx + dz * dz > 17 ** 2) continue
    if (front.yaw === undefined) return true
    const depth = dx * Math.sin(front.yaw) + dz * Math.cos(front.yaw)
    if (depth > 0 && depth < 12) return true
  }
  return false
}

// A point offset from one curb can be in a lane of the crossing street.
// Test the full road ribbons, including incoming one-way approaches.
function onRoad(p: Point, edges: Edge[]) {
  for (const { a, b, length, road } of edges) {
    const r = road.width / 2 + 0.55
    if (
      p.x < Math.min(a.x, b.x) - r ||
      p.x > Math.max(a.x, b.x) + r ||
      p.z < Math.min(a.z, b.z) - r ||
      p.z > Math.max(a.z, b.z) + r
    )
      continue
    const x = p.x - a.x,
      z = p.z - a.z,
      dx = b.x - a.x,
      dz = b.z - a.z
    const u = Math.max(0, Math.min(1, (x * dx + z * dz) / (length * length)))
    if ((x - u * dx) ** 2 + (z - u * dz) ** 2 < r * r) return true
  }
  return false
}

export function fillSidewalks(pop: Population, center: Pose, hero: Pose, near: Edge[], maxPed: number) {
  const { people, random } = pop
  if (people.rows.size >= maxPed) return
  const initial = pop.tickNo === 0
  const forwardX = -Math.sin(center.yaw),
    forwardZ = -Math.cos(center.yaw)
  const fronts = (pop.shops?.() ?? []).filter((s) => distance2(center, s) < 150 ** 2)
  const stops = destinations.filter((s) => distance2(center, s) < 175 ** 2)
  const roads = near.filter(
    (e) => (e.one || e.a.index < e.b.index) && distance2(center, e.a) < (150 + e.length) ** 2,
  )
  const options: Candidate[] = []
  for (const segment of roads) {
    const kind = segment.road.class
    if (segment.length < 4 || !walkable(kind)) continue
    // Court Street and the Oval's public approaches share the service tag
    // with private driveways and garage entrances.
    const service = kind === 'service'
    if (service && !/ (Street|Drive|Avenue|Place|Road)$/.test(segment.road.name)) continue
    const back = reverse(segment)
    // Sample by pavement length. Tiny segments on bends shouldn't attract
    // more walkers than a long block with unbroken frontage.
    const count = Math.max(1, Math.round(segment.length / (service ? 7.5 : 4.6)))
    for (let i = 0; i < count; i++) {
      for (const curb of [-1, 1]) {
        const edge = random() < 0.5 ? back : segment
        const side = edge === segment ? curb : -curb
        const u = (i + 0.24 + random() * 0.52) / count
        const s = edge.length * (edge === segment ? u : 1 - u)
        const p = shift(along(edge, s, 0, side), 0, random() * 0.7 - 0.35)
        const d = Math.sqrt(distance2(center, p))
        if (d < (initial ? 4 : 14) || d > 128) continue
        if (Math.abs(p.x) < 16 && p.z > 74 && p.z < 141) continue
        const facing = ((p.x - center.x) * forwardX + (p.z - center.z) * forwardZ) / d
        if (facing < -0.2 && d > 70) continue
        const retail = nearEntrance(p, fronts)
        const attraction = retail ? 38 : stops.some((a) => distance2(p, a) < 38 ** 2) ? 16 : 0
        const score = d - 29 * facing - attraction + random() * 48
        options.push({ p, edge, s, side, score, inView: facing > 0.45 })
      }
    }
  }
  options.sort((a, b) => a.score - b.score)
  // Defer occluded candidates until the visible sidewalks have been sampled.
  // On refills, avoid popping anyone into the immediate forward view.
  const deferred: Candidate[] = []
  let probes = 0
  const budget = Math.min(180, 40 + (maxPed - people.rows.size) * 3)
  for (const list of [options, deferred]) {
    for (const candidate of list) {
      if (people.rows.size >= maxPed || probes >= budget) return
      if (list === options && probes >= budget * 0.75 && deferred.length) break
      const { p, edge, s, side, inView } = candidate
      let crowded = false
      for (const other of people) {
        if (distance2(p, other.p) < 2.1 ** 2) {
          crowded = true
          break
        }
      }
      if (crowded || onRoad(p, roads)) continue
      probes++
      if (list === options && inView) {
        if (!pop.visible(center, p)) {
          deferred.push(candidate)
          continue
        }
        if (!initial && distance2(center, p) < 45 ** 2) continue
      }
      if (
        !pop.canStand(p, hero) ||
        !pop.visible(shift(p, 0, -2 * side), p) ||
        !pop.visible(p, shift(p, 1.8))
      )
        continue
      pop.person(p, edge, s, side)
    }
  }
}
