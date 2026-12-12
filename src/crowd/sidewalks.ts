import { wrap } from '../gameplay/drive'
import { along, dist, type Edge, type Network, type Node, type Point } from '../world/graph'
import { green, type Population } from '../world/traffic'
import type { Ped } from './types'

type Turn = { end: number; next?: Edge; farCurb?: Point }
const turns = new WeakMap<Ped, Turn>()
const sidewalks = new WeakMap<Node, Edge[]>()

export function walkable(kind: string) {
  return !/^(motorway|raceway|track|busway)|_link$/.test(kind)
}

export function reverse(e: Edge): Edge {
  return (
    e.b.out.find((o) => o.b === e.a && o.road === e.road) ?? {
      ...e,
      a: e.b,
      b: e.a,
      yaw: wrap(e.yaw + Math.PI),
    }
  )
}

// Pedestrians can follow a one-way street in either direction. Only index
// intersections that walkers visit, without adding reverse lanes to car routes.
function exits(net: Network, node: Node) {
  let arms = sidewalks.get(node)
  if (!arms) {
    arms = []
    for (const e of net.near(node, 0)) {
      if (e.a !== node && !(e.one && e.b === node)) continue
      if (!walkable(e.road.class)) continue
      arms.push(e.a === node ? e : reverse(e))
    }
    sidewalks.set(node, arms)
  }
  return arms
}

const offset = (e: Edge) => e.road.width / 2 + 1.2

function progress(e: Edge, p: Point) {
  const projection = ((p.x - e.a.x) * (e.b.x - e.a.x) + (p.z - e.a.z) * (e.b.z - e.a.z)) / e.length
  return Math.max(0, Math.min(e.length, projection))
}

// Intersect parallel sidewalk offsets, including oblique corners. Cap the
// setback at narrow forks and on short links between divided carriageways.
function setback(e: Edge, branch: Edge, radians: number) {
  const d = (offset(branch) - offset(e) * Math.cos(radians)) / Math.max(0.3, Math.sin(radians))
  return Math.min(e.length * 0.9, 16, Math.max(0, d))
}

function plan(pop: Population, ped: Ped): Turn {
  const { edge: e, side } = ped
  let ahead: Edge | undefined, corner: Edge | undefined
  let bend = Infinity,
    angle = 0
  for (const arm of exits(pop.net, e.b)) {
    if (arm.b === e.a) continue
    const turn = side * wrap(e.yaw - arm.yaw)
    if (Math.abs(turn) < bend) {
      ahead = arm
      bend = Math.abs(turn)
    }
    if (turn > angle && turn < 2.8) {
      corner = arm
      angle = turn
    }
  }
  // Turn at the near corner or continue on the same sidewalk across the side
  // street. Never aim diagonally through the centre of an intersection.
  if (!corner || angle < 0.55) return { end: e.length, next: ahead }
  const end = e.length - setback(e, corner, angle)
  if (!ahead || ahead === corner || bend > 0.65 || pop.random() < 0.32) return { end, next: corner }
  const farAngle = Math.PI - side * wrap(ahead.yaw - corner.yaw)
  const farCurb = along(ahead, setback(ahead, corner, farAngle), 0, side)
  return { end, next: ahead, farCurb }
}

export function turnBack(ped: Ped) {
  if (ped.circuit?.length) {
    ped.circuit.reverse()
    return
  }
  const route = turns.get(ped)
  const back = reverse(ped.edge)
  if (ped.cross && route?.farCurb && route.next) {
    // A blocked crosswalk is still a crosswalk on the way back. Keep
    // conversations and other idle gestures disabled until the curb.
    const farCurb = along(ped.edge, route.end, 0, ped.side)
    ped.edge = reverse(route.next)
    turns.set(ped, { end: progress(ped.edge, route.farCurb), next: back, farCurb })
  } else {
    turns.delete(ped)
    ped.cross = 0
    ped.edge = back
  }
  ped.s = progress(ped.edge, ped.p)
  ped.side *= -1
}

function circuit(ped: Ped, path: Point[], reach: number) {
  for (let i = 0; i < path.length; i++) {
    const target = path[0]
    if (dist(ped.p, target) > reach) {
      // The two Court Street circuits cross Meridian between storefronts.
      const from = path[path.length - 1]
      ped.cross = Number(from.x * target.x < 0 && Math.abs(target.x - from.x) > 10)
      return target
    }
    path.push(path.shift()!)
  }
  return null
}

export function nextStep(pop: Population, ped: Ped, dt: number): Point | null {
  const reach = Math.max(0.38, ped.speed * dt)
  if (ped.circuit?.length) return circuit(ped, ped.circuit, reach)
  // Skip tiny map segments without ever traversing an unbounded chain.
  for (let i = 0; i < 4; i++) {
    const e = ped.edge
    ped.s = progress(e, ped.p)
    let route = turns.get(ped)
    if (!route) {
      route = plan(pop, ped)
      turns.set(ped, route)
    }
    if (!ped.cross && ped.s + reach < route.end)
      return along(e, Math.min(route.end, ped.s + 3), 0, ped.side)

    if (route.farCurb && dist(ped.p, route.farCurb) > reach) {
      // Don't start late in the green phase. After stepping off the curb,
      // finish crossing even if the light changes or avoidance slows us down.
      if (
        !ped.cross &&
        e.b.signal &&
        ped.state !== 'flee' &&
        (!green(pop.time, e.yaw, e.b) || !green(pop.time + 5, e.yaw, e.b))
      )
        return null
      ped.cross = 1
      return route.farCurb
    }
    ped.cross = 0
    turns.delete(ped)
    if (route.next) ped.edge = route.next
    else turnBack(ped)
  }
  return null
}
