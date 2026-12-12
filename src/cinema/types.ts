import type { Vector3 } from 'three/webgpu'

// Positions are absolute ground pivots. Front points from the cast toward the lens.
export type Stage = {
  center: Vector3
  right: Vector3
  front: Vector3
  marks: Vector3[]
  depth: number
}

export type Shot = 'wide' | 'pair' | 'single' | 'shoulder' | 'reaction' | 'rise' | 'exit'

export type Beat = {
  shot: Shot
  speaker: number
  partner: number
  progress: number
  side: number
  drop?: number
}
