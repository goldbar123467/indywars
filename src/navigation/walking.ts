import {
  Router,
  type Edge,
  type Network,
  type Point,
  type RouteEnd,
  type RoutingData,
} from '../world/graph'

const blocked = 0
const street = 1
const oneWay = 2

function access(edge: Edge) {
  const kind = edge.road.class
  if (kind.startsWith('motorway') || kind === 'raceway') return blocked
  return edge.one ? oneWay : street
}

// The packed driving graph omits road classes and one-way flags. Gather one
// byte per directed edge in the same node/out order as Network.routingData().
// Bound main-thread work per update while the first walking route is pending.
export class WalkingAccess {
  readonly flags: Uint8Array
  private node = 0
  private cursor = 0

  constructor(private readonly net: Network) {
    this.flags = new Uint8Array(net.edges.length)
  }

  collect() {
    const nodes = this.net.nodes
    const end = Math.min(nodes.length, this.node + 12000)
    while (this.node < end) {
      for (const edge of nodes[this.node++].out) this.flags[this.cursor++] = access(edge)
    }
    return this.node === nodes.length
  }
}

// Terminal roads only join the rest of the driving graph via the motorway.
// In the flat game world there is a clear 32 m verge between the arrivals
// loop and South Service Road. Connect just these two mapped vertices for
// pedestrians. Do not infer links from proximity at other junctions.
// Coordinates derived from © OpenStreetMap contributors (ODbL).
function terminalCrossing({ x, z }: RoutingData) {
  let arrivals = -1
  let service = -1
  for (let i = 0; i < x.length; i++) {
    if (Math.abs(x[i] + 11882.1) < 0.1 && Math.abs(z[i] - 6166.69) < 0.1) arrivals = i
    if (Math.abs(x[i] + 11850.39) < 0.1 && Math.abs(z[i] - 6159.55) < 0.1) service = i
  }
  return arrivals >= 0 && service >= 0 ? { arrivals, service } : null
}

// Build once in the worker. Share coordinates and the disconnected-island
// rejection table with the car graph, but never modify its directed edges.
export function walkingRouter(graph: RoutingData, flags: Uint8Array) {
  const { x, z, component } = graph
  const offset = new Uint32Array(x.length + 1)
  const crossing = terminalCrossing(graph)
  if (crossing) {
    offset[crossing.arrivals + 1]++
    offset[crossing.service + 1]++
  }
  for (let a = 0; a < x.length; a++) {
    for (let i = graph.offset[a]; i < graph.offset[a + 1]; i++) {
      if (flags[i] !== blocked) offset[a + 1]++
      if (flags[i] === oneWay) offset[graph.target[i] + 1]++
    }
  }
  for (let i = 1; i < offset.length; i++) offset[i] += offset[i - 1]
  const cursor = offset.slice()
  const target = new Uint32Array(offset[x.length])
  const weight = new Float64Array(target.length)
  function link(a: number, b: number, length: number) {
    const j = cursor[a]++
    target[j] = b
    weight[j] = length
  }
  if (crossing) {
    const { arrivals: a, service: b } = crossing
    const length = Math.hypot(x[a] - x[b], z[a] - z[b])
    link(a, b, length)
    link(b, a, length)
  }
  for (let a = 0; a < x.length; a++) {
    for (let i = graph.offset[a]; i < graph.offset[a + 1]; i++) {
      if (flags[i] === blocked) continue
      const b = graph.target[i]
      const length = Math.hypot(x[a] - x[b], z[a] - z[b])
      link(a, b, length)
      if (flags[i] === oneWay) link(b, a, length)
    }
  }
  return new Router({ x, z, component, offset, target, weight })
}

// Sample the street in front of a storefront so a nearby alley behind
// the door cannot steal the route. Keep the actual door as the final point.
export function streetProbe(p: Point, yaw?: number): Point {
  if (yaw === undefined) return p
  return { x: p.x + 8 * Math.sin(yaw), z: p.z + 8 * Math.cos(yaw) }
}

export function walkingEnd(net: Network, p: Point, probe = p): RouteEnd {
  const end = { x: p.x, z: p.z, a: -1, b: -1, t: 0, back: true, cost: 0 }
  let best = Infinity
  for (const radius of [40, 160, 640]) {
    for (const e of net.near(probe, radius)) {
      if (access(e) === blocked) continue
      const dx = e.b.x - e.a.x,
        dz = e.b.z - e.a.z
      const x = probe.x - e.a.x,
        z = probe.z - e.a.z
      const t = Math.max(0, Math.min(1, (x * dx + z * dz) / (dx * dx + dz * dz)))
      const d = (x - t * dx) ** 2 + (z - t * dz) ** 2
      if (d >= best) continue
      best = d
      end.a = e.a.index
      end.b = e.b.index
      end.t = t
      end.cost = e.length
    }
    if (best <= radius * radius) break
  }
  return end
}
