import { dist, towards, type Network, type Point } from '../world/graph'
import type { Population } from '../world/traffic'

type Unit = ReturnType<Population['driver']>
type Route = {
  path: Point[]
  next: number
  age: number
  goal: Point
  partial: boolean
}

// Despawning a unit also releases its path. Never use civilian lane progress
// as the chase cursor because the steering controller can leave that lane.
const routes = new WeakMap<Unit, Route>()

function plan(net: Network, v: Unit, target: Point): Route {
  const goal = { x: target.x, z: target.z }
  const road = net.closest(goal)
  // A predicted or search position can lie inside a block. Stop the route
  // on the road and let the controller handle any visible final approach.
  const end = towards(road.edge.a, road.edge.b, road.s / road.edge.length)
  const path = net.route(v.p, end)
  if (path.length >= 2) {
    const partial = path.length > 64
    if (partial) path.length = 64
    return { path, next: 1, age: 0, goal, partial }
  }

  // The directed search may exhaust its budget or hit a disconnected road.
  // Continue along pavement to the next junction before trying again.
  const { edge } = net.closest(v.p)
  const reverse = !edge.one && Math.cos(edge.yaw - v.p.yaw) < 0
  const junction = reverse ? edge.a : edge.b
  const previous = reverse ? edge.b : edge.a
  const fallback: Point[] = [{ x: v.p.x, z: v.p.z }, junction]
  let best = Infinity
  for (const exit of junction.out) {
    const turn = (exit.b === previous ? 30 : 0) - 5 * Math.cos(exit.yaw - v.p.yaw)
    const score = dist(exit.b, end) + exit.length + turn
    if (score < best) {
      best = score
      fallback[2] = exit.b
    }
  }
  return { path: fallback, next: 1, age: 0, goal, partial: true }
}

function project(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const lengthSq = dx * dx + dz * dz
  if (lengthSq < 0.001) return b
  const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSq
  return towards(a, b, Math.max(0, Math.min(1, t)))
}

function advance(route: Route, p: Point) {
  const { path } = route
  let i = route.next
  let foot = project(p, path[i - 1], path[i])
  while (i + 1 < path.length && dist(foot, path[i]) < 1.8) {
    const next = project(p, path[i], path[i + 1])
    if (dist(p, path[i]) > 3 && dist(p, next) >= dist(p, foot)) break
    foot = next
    i++
  }
  route.next = i
  return foot
}

/** Steering target in world metres. The caller owns motion and collision checks. */
export function waypoint(net: Network, v: Unit, target: Point, dt: number): Point {
  if (!net.edges.length) return v.p
  let route = routes.get(v)
  if (!route) {
    route = plan(net, v, target)
    routes.set(v, route)
  }
  route.age += dt
  let foot = advance(route, v.p)
  if (route.age >= 0.32) {
    const moved = dist(route.goal, target)
    const nearEnd = dist(v.p, route.path[route.path.length - 1]) < 18
    if (
      moved > (nearEnd ? 3 : 11) ||
      dist(v.p, foot) > 7 ||
      (route.partial && (nearEnd || route.age >= 1.3))
    ) {
      route = plan(net, v, target)
      routes.set(v, route)
      foot = advance(route, v.p)
    }
  }

  // Measure lookahead along the polyline, so dense OSM vertices do not
  // change steering sensitivity. Limit corner cutting at higher speeds.
  let ahead = Math.max(3.5, Math.min(11, 3.5 + v.speed * 0.36) - dist(v.p, foot) * 0.5)
  const { path } = route
  for (let i = route.next; i < path.length; i++) {
    const length = dist(foot, path[i])
    if (length >= ahead) return towards(foot, path[i], ahead / length)
    ahead -= length
    foot = path[i]
  }
  return foot
}
