import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import { dist, towards, type Network, type Point, type Router } from '../world/graph'
import type { GpsMessage } from './gps.worker'
import { drawRadar } from './radar'
import { streetProbe, WalkingAccess, walkingEnd, walkingRouter } from './walking'

type Search = { from: Point; to: Point; sent: number; driving: boolean }
type Plan = Search & { path: Point[] }
const copy = ({ x, z }: Point): Point => ({ x, z })

// path[0] follows the player. path[1] stays on the route so small deviations
// accumulate against the actual street even when the player moves very slowly.
function advance(path: Point[], player: Point, target: Point) {
  let best = Infinity
  let next = 2
  let fraction = 0
  let ahead = 0
  // Only inspect the near end of the remaining route. Looking arbitrarily far
  // ahead can skip an entire loop at a crossing or a highway interchange.
  for (let i = 2; i < path.length && ahead < 48; i++) {
    const a = path[i - 1]
    const dx = path[i].x - a.x
    const dz = path[i].z - a.z
    const length2 = dx * dx + dz * dz
    const x = player.x - a.x
    const z = player.z - a.z
    const t = Math.max(0, Math.min(1, (x * dx + z * dz) / (length2 || 1)))
    const d2 = (x - t * dx) ** 2 + (z - t * dz) ** 2
    if (d2 < best) {
      best = d2
      next = i
      fraction = t
    }
    ahead += Math.sqrt(length2)
  }
  if (next > 2) path.splice(1, next - 2)
  path[0] = copy(player)
  path[1] = towards(path[1], path[2], fraction)
  path[path.length - 1] = copy(target)
  return Math.sqrt(best)
}

export class Navigation {
  private net: Network
  private readonly empty: Point[] = []
  private worker: Worker | null = null
  private access?: WalkingAccess
  private sentAccess = false
  private localFoot?: Router
  private readonly approach: Point[] = []
  private local = typeof Worker === 'undefined'
  private pending: Search | null = null
  private plan: Plan | null = null

  constructor(private readonly game: Game) {
    this.net = game.net
  }

  private stopWorker() {
    this.worker?.terminate()
    this.worker = null
    this.sentAccess = false
    this.pending = null
  }

  dispose() {
    this.stopWorker()
    this.access = undefined
    this.localFoot = undefined
    this.plan = null
    this.game.path = this.empty
  }

  private fallback() {
    this.stopWorker()
    this.local = true
  }

  private startWorker() {
    const worker = new Worker(new URL('./gps.worker.ts', import.meta.url), { type: 'module' })
    this.worker = worker
    worker.onmessage = ({ data }: MessageEvent<Point[]>) => {
      if (this.worker === worker && this.pending) this.finish(this.pending, data)
    }
    worker.onerror = worker.onmessageerror = () => {
      if (this.worker === worker) this.fallback()
    }
    // This snapshot has independent buffers. Traffic retains its own router
    // and the spatial index stays on the main thread for both users.
    const graph = this.net.routingData()
    const buffers = new Set(Object.values(graph).map((a) => a.buffer as ArrayBuffer))
    worker.postMessage({ graph } satisfies GpsMessage, [...buffers])
    return worker
  }

  private search(player: Point, target: Point, sent: number) {
    const { driving } = this.game
    const walking = !driving
    if (walking) {
      this.access ??= new WalkingAccess(this.net)
      if (!this.access.collect()) return
    }
    const from = copy(player)
    const to = copy(target)
    const request = { from, to, sent, driving }
    const shop = this.game.shops?.find((s) => s.x === to.x && s.z === to.z)
    const probe = streetProbe(to, shop?.yaw)
    const start = walking ? walkingEnd(this.net, from) : this.net.snap(from)
    const end = walking ? walkingEnd(this.net, to, probe) : { ...this.net.snap(probe), ...to }
    if (!this.local) {
      try {
        const worker = this.worker ?? this.startWorker()
        this.pending = request
        const flags = walking && !this.sentAccess ? this.access?.flags : undefined
        worker.postMessage({ from: start, to: end, walking, flags } satisfies GpsMessage)
        if (flags) this.sentAccess = true
        return
      } catch {
        this.fallback()
      }
    }
    if (walking && this.access) {
      this.localFoot ??= walkingRouter(this.net.routingData(), this.access.flags)
      this.finish(request, this.localFoot.route(start, end, 8192))
    } else {
      const path = this.net.route(from, probe)
      if (shop && path.length) path.push(to)
      this.finish(request, path)
    }
  }

  private finish(request: Search, path: Point[]) {
    this.pending = null
    const { destination, pose, net, driving } = this.game
    if (!destination || this.net !== net || request.driving !== driving || dist(request.from, pose) > 48)
      return
    if (dist(request.to, destination) > this.tolerance()) return
    if (path.length >= 2) {
      path.unshift(request.from)
      advance(path, pose, destination)
    } else path = this.empty
    this.plan = { ...request, path }
    this.game.path = path
  }

  private tolerance() {
    const step = this.game.mission?.step?.type
    return step === 'follow' || step === 'chase' ? 36 : 0
  }

  private navigate() {
    const { net, destination, pose, driving } = this.game
    if (this.net !== net) {
      this.dispose()
      this.net = net
    }
    const now = performance.now()
    if (this.pending && now - this.pending.sent > 5000) {
      // A timed-out query must never repeat on the rendering thread.
      const failed = this.pending
      this.stopWorker()
      this.finish(failed, this.empty)
    }
    if (!destination || !net.edges.length) {
      this.plan = null
      this.game.path = this.empty
      return
    }
    // At the storefront, do not lead the player back to the road centre.
    if (!driving && dist(pose, destination) <= 20) {
      const shop = this.game.shops?.find((s) => s.x === destination.x && s.z === destination.z)
      if (shop && (pose.x - shop.x) * Math.sin(shop.yaw) + (pose.z - shop.z) * Math.cos(shop.yaw) >= 0) {
        this.plan = null
        this.approach[0] = copy(pose)
        this.approach[1] = copy(destination)
        this.game.path = this.approach
        return
      }
    }
    const moved = this.plan ? dist(this.plan.to, destination) : Infinity
    if (moved > this.tolerance() || this.plan?.driving !== driving) this.plan = null
    const plan = this.plan
    const drift = plan?.path.length
      ? advance(plan.path, pose, destination)
      : plan
        ? dist(plan.from, pose)
        : Infinity
    if (drift > 48) this.plan = null

    // One outstanding search at most. During rapid waypoint changes the next
    // update submits only the latest destination. Cache failed searches too.
    const reroute = plan && now - plan.sent >= 350 && (drift > 15 || moved > 8)
    if (!this.pending && (!this.plan || reroute)) this.search(pose, destination, now)
    this.game.path = this.plan?.path ?? this.empty
  }

  update(canvas: HTMLCanvasElement | null, settings: Settings) {
    this.navigate()
    if (canvas) drawRadar(canvas, this.game, settings)
  }
}
