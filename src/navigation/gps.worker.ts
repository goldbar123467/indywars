import { Router, type RouteEnd, type RoutingData } from '../world/graph'
import { walkingRouter } from './walking'

export type GpsMessage =
  { graph: RoutingData } | { from: RouteEnd; to: RouteEnd; walking: boolean; flags?: Uint8Array }

let graph: RoutingData
let car: Router
let foot: Router
self.onmessage = ({ data }: MessageEvent<GpsMessage>) => {
  if ('graph' in data) {
    graph = data.graph
    car = new Router(graph)
    return
  }
  if (data.flags) foot = walkingRouter(graph, data.flags)
  const router = data.walking ? foot : car
  globalThis.postMessage(router.route(data.from, data.to))
}
