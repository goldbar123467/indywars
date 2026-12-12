import R from '@dimforge/rapier3d-compat'
import type { Pose } from '../gameplay/drive'
import type { Model } from '../physics/car'
import type { Manifest, MapData } from '../world/assets'
import type { Point, XY } from '../world/graph'

const cell = (v: number) => Math.floor(v / 40)
const key = (x: number, z: number) => x * 65536 + z
const upright = { x: 0, y: 0, z: 0, w: 1 }
const body = new R.Capsule(0.49, 0.29)
type Block = { left: number; right: number; top: number; bottom: number; points: XY[] }

// The title can run before the first physics step. Streamed wall triangles
// also have no interior, so testing for wall contacts alone misses bad spawns.
export class StreetSpace {
  private blocks = new Map<number, Block[]>()

  constructor(map: MapData) {
    for (const { points } of map.buildings) {
      let left = Infinity,
        top = Infinity,
        right = -Infinity,
        bottom = -Infinity
      for (const [x, z] of points) {
        left = Math.min(left, x - 0.3)
        right = Math.max(right, x + 0.3)
        top = Math.min(top, z - 0.3)
        bottom = Math.max(bottom, z + 0.3)
      }
      const block = { left, right, top, bottom, points }
      for (let i = cell(left); i <= cell(right); i++) {
        for (let j = cell(top); j <= cell(bottom); j++) {
          const k = key(i, j)
          const list = this.blocks.get(k)
          if (list) list.push(block)
          else this.blocks.set(k, [block])
        }
      }
    }
  }

  blocked({ x, z }: Point) {
    if (x * x + z * z < 51.32 ** 2) return true // raised Monument Circle curb
    const list = this.blocks.get(key(cell(x), cell(z)))
    if (!list) return false
    for (const { left, right, top, bottom, points } of list) {
      if (x < left || x > right || z < top || z > bottom) continue
      let inside = false
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, az] = points[j],
          [bx, bz] = points[i]
        const dx = bx - ax,
          dz = bz - az
        if (az > z !== bz > z && x < ax + ((z - az) * dx) / dz) inside = !inside
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
        if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < 0.29 ** 2) return true
      }
      if (inside) return true
    }
    return false
  }
}

export function clearGround(world: R.World, blocks: StreetSpace | undefined, p: Point) {
  if (blocks?.blocked(p)) return false
  // One walking step is <= 0.164 m, shorter than the capsule radius. A
  // sub-metre stride cannot skip a thin two-sided wall between endpoints.
  return !world.intersectionWithShape(
    { x: p.x, y: 0.9, z: p.z },
    upright,
    body,
    R.QueryFilterFlags.ONLY_FIXED,
  )
}

export function vehicleCovers(p: Point, car: Pose, kind: Model, manifest: Manifest, margin = 0.42) {
  const dx = p.x - car.x,
    dz = p.z - car.z
  if (Math.abs(dx) > 7 || Math.abs(dz) > 7) return false
  const sin = Math.sin(car.yaw),
    cos = Math.cos(car.yaw)
  const bounds = manifest[kind]?.colliders[0]?.max
  return (
    Math.abs(dx * cos - dz * sin) < (bounds?.[0] ?? 1) + margin &&
    Math.abs(dx * sin + dz * cos) < (bounds?.[2] ?? 2.4) + margin
  )
}
