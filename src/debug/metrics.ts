import type { View } from '../render/view'
export type Stats = {
  fps: number
  cpu: number
  gpu: number
  draws: number
  triangles: number
  textures: number
  geometries: number
  heap: number | null
}
export function sample(view: View, ms: number, cpu: number): Stats {
  const { render, memory } = view.renderer.info
  const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    ?.usedJSHeapSize
  return {
    fps: 1000 / ms,
    cpu,
    gpu: view.state.gpuMs,
    draws: render.drawCalls,
    triangles: render.triangles,
    textures: memory.textures,
    geometries: memory.geometries,
    heap: heap ? heap / 1e6 : null,
  }
}
export class Benchmark {
  frames: number[] = []
  peakDraws = 0
  peakTris = 0
  peakHeap = 0
  elapsed = 0
  minScale = 1
  add(ms: number, data: Stats, scale: number) {
    this.minScale = Math.min(this.minScale, scale)
    this.frames.push(ms)
    this.elapsed += ms
    this.peakDraws = Math.max(this.peakDraws, data.draws)
    this.peakTris = Math.max(this.peakTris, data.triangles)
    this.peakHeap = Math.max(this.peakHeap, data.heap ?? 0)
  }
  result() {
    const list = [...this.frames].sort((a, b) => a - b)
    const percentile = (p: number) => list[Math.ceil(p * list.length) - 1]
    return {
      frames: list.length,
      minScale: this.minScale,
      elapsedMs: this.elapsed,
      avgMs: this.elapsed / list.length,
      p95Ms: percentile(0.95),
      p99Ms: percentile(0.99),
      fps: (1000 * list.length) / this.elapsed,
      maxDraws: this.peakDraws,
      maxTriangles: this.peakTris,
      maxHeapMB: this.peakHeap || null,
    }
  }
}
