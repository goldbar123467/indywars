import { Router, type RouteEnd, type RoutingData } from '../world/graph'

export type GpsMessage = { graph: RoutingData } | { from: RouteEnd; to: RouteEnd }

let router: Router
self.onmessage = ({ data }: MessageEvent<GpsMessage>) => {
  if ('graph' in data) {
    router = new Router(data.graph)
    return
  }
  globalThis.postMessage(router.route(data.from, data.to))
}
