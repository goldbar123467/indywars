import type { MapData, Road } from './assets'
import type { Pose } from '../gameplay/drive'

export type Point = { x: number; z: number }
export type XY = [number, number]
export const point = ([x, z]: XY): Point => ({ x, z })
export const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z)
export const angle = (p: Point, q: Point) => Math.atan2(p.x - q.x, p.z - q.z)
export const shift = (p: Pose, forward: number, right = 0): Pose => ({
  x: p.x - forward * Math.sin(p.yaw) + right * Math.cos(p.yaw),
  z: p.z - forward * Math.cos(p.yaw) - right * Math.sin(p.yaw),
  yaw: p.yaw,
})
export const towards = (p: Point, q: Point, t: number): Point => ({
  x: p.x + (q.x - p.x) * t,
  z: p.z + (q.z - p.z) * t,
})
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export class Node {
  out: Edge[] = []
  signal = false
  stop = false
  bus = false
  index = -1
  constructor(
    public x: number,
    public z: number,
  ) {}
}
export type Edge = {
  a: Node
  b: Node
  length: number
  yaw: number
  road: Road
  limit: number
  lanes: number
  one: boolean
}
export function along(edge: Edge, s: number, lane: number, sidewalk = 0): Pose {
  const { a, b, length, yaw, one, road, lanes } = edge
  const p = towards(a, b, Math.max(0, Math.min(1, s / length)))
  const lateral = sidewalk
    ? sidewalk * (road.width / 2 + 1.2)
    : one
      ? (lane - (lanes - 1) / 2) * 3.1
      : Math.min(road.width * 0.5 - 1.25, 1.75 + lane * 3.05)
  return shift({ ...p, yaw }, 0, lateral)
}

function speed(road: Road) {
  const num = parseFloat(road.speed || '')
  if (num > 0) return Math.min(33, num * (/mph/i.test(road.speed || '') ? 0.44704 : 1 / 3.6))
  return road.class?.includes('motorway') ? 26 : road.width >= 14 ? 13 : 10.5
}

const CELL = 100
const MAX_SEGMENT = 85
const key = (x: number, z: number) => x * 20000 + z
const cost = (e: Edge) => e.length * (e.road.width < 7 ? 1.4 : 1)
const excluded = new Set(['footway', 'cycleway', 'path', 'pedestrian', 'steps'])

export class Network {
  edges: Edge[] = []
  cells = new Map<number, Edge[]>()
  nodes: Node[] = []
  private minX = Infinity
  private minZ = Infinity
  private maxX = -Infinity
  private maxZ = -Infinity
  private readonly data: RoutingData
  private trafficRouter?: Router

  constructor(map: MapData) {
    this.build(map.roads)
    this.controls(map)
    this.data = pack(this.nodes, this.edges.length)
  }

  private build(roads: Road[]) {
    const points = new Map<number, Node>()
    const create = (x: number, z: number) => {
      const n = new Node(x, z)
      n.index = this.nodes.length
      this.nodes.push(n)
      return n
    }
    // Worldgen preserves shared OSM vertices to the centimetre. Only join those
    // vertices. A geometric crossing or subdivision at an overpass is not a turn.
    const vertex = ([x, z]: XY) => {
      const k = Math.round(x * 100) * 10000000 + Math.round(z * 100)
      let n = points.get(k)
      if (!n) {
        n = create(x, z)
        points.set(k, n)
      }
      return n
    }
    for (const road of roads) {
      if (excluded.has(road.class) || road.points.length < 2) continue
      const reverse = road.oneway === '-1'
      const one = reverse || ['yes', '1', 'true'].includes(road.oneway)
      const lanes = Math.max(1, Math.min(3, Math.floor((road.lanes || 2) / (one ? 1 : 2))))
      const limit = speed(road)
      const link = (a: Node, b: Node, length: number, cell: Edge[]) => {
        const edge = { a, b, road, one, lanes, length, limit, yaw: angle(a, b) }
        this.edges.push(edge)
        a.out.push(edge)
        cell.push(edge)
      }
      let u = vertex(road.points[0])
      for (let i = 1; i < road.points.length; i++) {
        const v = vertex(road.points[i])
        if (u === v) continue
        const count = Math.ceil(dist(u, v) / MAX_SEGMENT)
        let a = u
        for (let j = 1; j <= count; j++) {
          const b =
            j === count ? v : create(u.x + ((v.x - u.x) * j) / count, u.z + ((v.z - u.z) * j) / count)
          const length = dist(a, b)
          const x = Math.floor((a.x + b.x) / (2 * CELL))
          const z = Math.floor((a.z + b.z) / (2 * CELL))
          const k = key(x, z)
          let cell = this.cells.get(k)
          if (!cell) {
            cell = []
            this.cells.set(k, cell)
            this.minX = Math.min(this.minX, x)
            this.maxX = Math.max(this.maxX, x)
            this.minZ = Math.min(this.minZ, z)
            this.maxZ = Math.max(this.maxZ, z)
          }
          if (!reverse) link(a, b, length, cell)
          if (!one || reverse) link(b, a, length, cell)
          a = b
        }
        u = v
      }
    }
  }

  private controls(map: MapData) {
    const tags = [
      ['signal', map.signals],
      ['stop', map.stops],
      ['bus', map.busStops],
    ] as const
    for (const [kind, list] of tags) {
      const r = kind === 'bus' ? 42 : 15
      for (const xy of list || []) {
        const p = point(xy)
        let closest: Node | undefined
        let best = r * r
        for (const e of this.near(p, r)) {
          const da = (e.a.x - p.x) ** 2 + (e.a.z - p.z) ** 2
          const db = (e.b.x - p.x) ** 2 + (e.b.z - p.z) ** 2
          if (Math.min(da, db) < best) {
            closest = da < db ? e.a : e.b
            best = Math.min(da, db)
          }
        }
        if (closest) closest[kind] = true
      }
    }
    // Count distinct approaches, including incoming-only streets. Explicit stop
    // signs take precedence over inferred signals on broad arterial crossings.
    const arms = new Uint8Array(this.nodes.length)
    const major = new Uint8Array(this.nodes.length)
    for (const e of this.edges) {
      if (!e.one && e.a.index > e.b.index) continue
      if (e.road.class?.startsWith('motorway') || e.road.class === 'raceway') continue
      arms[e.a.index]++
      arms[e.b.index]++
      if (e.road.width >= 13) major[e.a.index] = major[e.b.index] = 1
    }
    for (const n of this.nodes) {
      if (!n.stop && arms[n.index] >= 4 && major[n.index]) n.signal = true
    }
  }

  near(p: Point, r: number) {
    const edges: Edge[] = []
    // Cells contain midpoints. Allow half a segment to cover both endpoints.
    const range = r + MAX_SEGMENT / 2
    const left = Math.max(this.minX, Math.floor((p.x - range) / CELL))
    const right = Math.min(this.maxX, Math.floor((p.x + range) / CELL))
    const top = Math.max(this.minZ, Math.floor((p.z - range) / CELL))
    const bottom = Math.min(this.maxZ, Math.floor((p.z + range) / CELL))
    for (let x = left; x <= right; x++) {
      for (let z = top; z <= bottom; z++) {
        const list = this.cells.get(key(x, z))
        if (list) for (const e of list) edges.push(e)
      }
    }
    return edges
  }

  private project(p: Point) {
    if (!this.edges.length) throw new Error('No drivable roads in map')
    const cx = Math.max(this.minX, Math.min(this.maxX, Math.floor(p.x / CELL)))
    const cz = Math.max(this.minZ, Math.min(this.maxZ, Math.floor(p.z / CELL)))
    let best = Infinity,
      edge = this.edges[0],
      t = 0
    let rightSide = false
    const visit = (x: number, z: number) => {
      const list = this.cells.get(key(x, z))
      if (!list) return
      for (const e of list) {
        const dx = e.b.x - e.a.x,
          dz = e.b.z - e.a.z
        const u = p.x - e.a.x,
          v = p.z - e.a.z
        const f = Math.min(1, Math.max(0, (u * dx + v * dz) / (dx * dx + dz * dz)))
        const d = (u - f * dx) ** 2 + (v - f * dz) ** 2
        const right = dx * v - dz * u >= 0
        if (d < best - 1e-8 || (!rightSide && right && Math.abs(d - best) < 1e-8)) {
          best = d
          edge = e
          t = f
          rightSide = right
        }
      }
    }
    // Visit each ring once. Unseen segments cannot approach closer than the
    // nearest unvisited cell boundary minus half their maximum length.
    const end = Math.max(cx - this.minX, this.maxX - cx, cz - this.minZ, this.maxZ - cz)
    for (let ring = 0; ring <= end; ring++) {
      const l = cx - ring,
        r = cx + ring,
        u = cz - ring,
        d = cz + ring
      for (let x = Math.max(l, this.minX); x <= Math.min(r, this.maxX); x++) {
        if (u >= this.minZ) visit(x, u)
        if (ring && d <= this.maxZ) visit(x, d)
      }
      for (let z = Math.max(u + 1, this.minZ); z <= Math.min(d - 1, this.maxZ); z++) {
        if (l >= this.minX) visit(l, z)
        if (r <= this.maxX) visit(r, z)
      }
      const reach = Math.sqrt(best) + MAX_SEGMENT / 2
      if (
        (l <= this.minX || p.x - l * CELL >= reach) &&
        (r >= this.maxX || (r + 1) * CELL - p.x >= reach) &&
        (u <= this.minZ || p.z - u * CELL >= reach) &&
        (d >= this.maxZ || (d + 1) * CELL - p.z >= reach)
      )
        break
    }
    return { edge, t, d: Math.sqrt(best) }
  }

  closest(p: Point) {
    const { edge, t, d } = this.project(p)
    const s = t * edge.length
    return { edge, s, d, p: along(edge, s, 0) }
  }

  snap(p: Point): RouteEnd {
    const { x, z } = p
    if (!this.edges.length || !Number.isFinite(x) || !Number.isFinite(z)) {
      return { x, z, a: -1, b: -1, t: 0, back: false, cost: 0 }
    }
    const { edge, t } = this.project(p)
    return { x, z, a: edge.a.index, b: edge.b.index, t, back: !edge.one, cost: cost(edge) }
  }

  // Give the GPS worker owned buffers. Transferring these never detaches the
  // compact graph used for synchronous local traffic.
  routingData(): RoutingData {
    const { x, z, offset, target, weight, component } = this.data
    return {
      x: x.slice(),
      z: z.slice(),
      offset: offset.slice(),
      target: target.slice(),
      weight: weight.slice(),
      component: component.slice(),
    }
  }

  route(from: Point, to: Point): Point[] {
    this.trafficRouter ??= new Router(this.data)
    return this.trafficRouter.route(this.snap(from), this.snap(to), 8192)
  }
}

export type RouteEnd = Point & { a: number; b: number; t: number; back: boolean; cost: number }
export type RoutingData = {
  x: Float64Array
  z: Float64Array
  offset: Uint32Array
  target: Uint32Array
  weight: Float64Array
  component: Uint32Array
}

// Compressed sparse rows keep worker transfer independent of the cyclic
// Node/Edge/Road objects. Union by size rejects disconnected islands in O(1)
// at query time. Actual traversal below still respects all directed edges.
function pack(nodes: Node[], edgeCount: number): RoutingData {
  const n = nodes.length
  const x = new Float64Array(n),
    z = new Float64Array(n)
  const offset = new Uint32Array(n + 1),
    target = new Uint32Array(edgeCount)
  const weight = new Float64Array(edgeCount)
  const sets = new Int32Array(n).fill(-1)
  const root = (k: number) => {
    while (sets[k] >= 0) k = sets[k]
    return k
  }
  let i = 0
  for (const node of nodes) {
    const a = node.index
    x[a] = node.x
    z[a] = node.z
    offset[a] = i
    for (const e of node.out) {
      target[i] = e.b.index
      weight[i++] = cost(e)
      let u = root(a),
        v = root(e.b.index)
      if (u === v) continue
      if (sets[u] > sets[v]) {
        const tmp = u
        u = v
        v = tmp
      }
      sets[u] += sets[v]
      sets[v] = u
    }
  }
  offset[n] = i
  const component = new Uint32Array(n)
  for (let j = 0; j < n; j++) component[j] = root(j)
  return { x, z, offset, target, weight, component }
}

// One indexed binary heap per router. A node enters the heap at most once per
// search. A generation stamp avoids clearing county-sized arrays on each turn.
export class Router {
  private readonly heap: Uint32Array
  private readonly position: Int32Array
  private readonly seen: Uint32Array
  private readonly parent: Int32Array
  private readonly distance: Float64Array
  private readonly priority: Float64Array
  private generation = 0
  private size = 0
  private goalX = 0
  private goalZ = 0
  private bias = 1

  constructor(private readonly data: RoutingData) {
    const n = data.x.length
    this.heap = new Uint32Array(n)
    this.position = new Int32Array(n)
    this.seen = new Uint32Array(n)
    this.parent = new Int32Array(n)
    this.distance = new Float64Array(n)
    this.priority = new Float64Array(n)
  }

  private relax(node: number, g: number, prev: number) {
    const { seen, position, priority, heap } = this
    let i: number
    if (seen[node] === this.generation) {
      i = position[node]
      if (i < 0 || g >= this.distance[node]) return
    } else {
      seen[node] = this.generation
      i = this.size++
    }
    this.parent[node] = prev
    this.distance[node] = g
    const dx = this.data.x[node] - this.goalX,
      dz = this.data.z[node] - this.goalZ
    const score = g + this.bias * Math.sqrt(dx * dx + dz * dz)
    priority[node] = score
    while (i > 0) {
      const up = (i - 1) >> 1
      const other = heap[up]
      if (priority[other] <= score) break
      heap[i] = other
      position[other] = i
      i = up
    }
    heap[i] = node
    position[node] = i
  }

  private pop() {
    const { heap, priority, position } = this
    const node = heap[0]
    position[node] = -1
    const last = heap[--this.size]
    if (this.size > 0) {
      let i = 0
      while (2 * i + 1 < this.size) {
        let child = 2 * i + 1
        if (child + 1 < this.size && priority[heap[child + 1]] < priority[heap[child]]) child++
        if (priority[last] <= priority[heap[child]]) break
        heap[i] = heap[child]
        position[heap[i]] = i
        i = child
      }
      heap[i] = last
      position[last] = i
    }
    return node
  }

  route(from: RouteEnd, to: RouteEnd, budget = Infinity): Point[] {
    const { x, z, offset, target, weight, component } = this.data
    if (from.a < 0 || to.a < 0 || component[from.a] !== component[to.a]) return []
    const sx = x[from.a] + from.t * (x[from.b] - x[from.a])
    const sz = z[from.a] + from.t * (z[from.b] - z[from.a])
    this.goalX = x[to.a] + to.t * (x[to.b] - x[to.a])
    this.goalZ = z[to.a] + to.t * (z[to.b] - z[to.a])

    // A journey can start and finish partway along the same segment, without
    // ever reaching an intersection. A one-way trip backwards needs a loop.
    const same = from.a === to.a && from.b === to.b
    const reverse = from.a === to.b && from.b === to.a
    const direct = (same && (from.back || to.t >= from.t)) || reverse
    let end = -1
    if (!direct) {
      this.size = 0
      this.generation = (this.generation + 1) >>> 0
      if (this.generation === 0) {
        this.seen.fill(0)
        this.generation = 1
      }
      // Worker GPS uses admissible Euclidean A*. Synchronous traffic prefers
      // progress toward distant goals and has a fixed per-request work cap.
      this.bias = Number.isFinite(budget) && dist(from, to) > 1500 ? 1.3 : 1
      this.relax(from.b, (1 - from.t) * from.cost, -1)
      if (from.back || from.t === 0) this.relax(from.a, from.t * from.cost, -1)
      let best = Infinity
      while (this.size && budget-- > 0 && this.priority[this.heap[0]] < best) {
        const node = this.pop()
        const g = this.distance[node]
        let arrival = Infinity
        if (node === to.a) arrival = g + to.t * to.cost
        if (node === to.b && (to.back || to.t === 1)) arrival = g + (1 - to.t) * to.cost
        if (arrival < best) {
          best = arrival
          end = node
        }
        for (let i = offset[node]; i < offset[node + 1]; i++) {
          this.relax(target[i], g + weight[i], node)
        }
      }
      if (end < 0) return []
    }

    // Keep exact pin positions and include the road access legs for off-road
    // pins. Skip sub-lane offsets that would turn traffic sideways at startup.
    const path: Point[] = [{ x: to.x, z: to.z }]
    if (Math.hypot(to.x - this.goalX, to.z - this.goalZ) > 3) path.push({ x: this.goalX, z: this.goalZ })
    for (let n = end; n >= 0; n = this.parent[n]) {
      const last = path[path.length - 1]
      if (x[n] !== last.x || z[n] !== last.z) path.push({ x: x[n], z: z[n] })
    }
    const last = path[path.length - 1]
    if (Math.hypot(from.x - sx, from.z - sz) > 3 && (last.x !== sx || last.z !== sz)) {
      path.push({ x: sx, z: sz })
    }
    if (path.length === 1 || dist(from, path[path.length - 1]) > 0) path.push({ x: from.x, z: from.z })
    return path.reverse()
  }
}
