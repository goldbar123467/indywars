import R from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three/webgpu'
import type { Pose } from '../gameplay/drive'
import type { Model } from '../physics/car'
import type { Population } from '../world/traffic'
import type { Stage } from './types'

const ground = 0.008 // Match the pedestrian rig over the flat COL_ground plane.
const depths = [5.3, 3.4, 1.6]

// Give each end of the conversation a little foreground. The middle actor
// can then look at either partner without turning their back on the lens.
function marks(stage: Stage, count: number, span: number) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (2 * i) / (count - 1) - 1
    const arc = count < 3 ? 0 : 0.41 * t * t - 0.18
    stage.marks.push(
      stage.center
        .clone()
        .addScaledVector(stage.right, span * t)
        .addScaledVector(stage.front, arc),
    )
  }
  return stage
}

/** Resolve once on entry. Both the cast and camera use the same local axes
 * for every cut, even when the player arrived facing a wall. */
export function stageScene(
  pose: Pose,
  car: Pose,
  driving: boolean,
  pop: Population,
  count: number,
  side: number,
  model: Model = 'bus',
): Stage {
  const span = count === 2 ? 0.9 : count === 3 ? 1.25 : (count - 1) * 0.51
  const width = Math.max(1.55, span + 0.75) + 0.2
  const origin = driving ? car : pose
  const proxies = pop.manifest[model]?.colliders ?? []
  const chassis = proxies.find((proxy) => proxy.name === 'COL_chassis') ?? proxies[0]
  const radius = (axis: number) => Math.max(Math.abs(chassis.min[axis]), Math.abs(chassis.max[axis]))
  const halfWidth = chassis ? radius(0) : 1.24
  const halfLength = chassis ? radius(2) : 5.25
  const byCar = Math.hypot(origin.x - car.x, origin.z - car.z) < halfLength + span + 2
  const base = byCar ? car.yaw : pose.yaw
  const crowd = Array.from(pop.people, (person) => person.p).filter(
    (p) => Math.hypot(p.x - origin.x, p.z - origin.z) < 20,
  )
  let best: Stage | undefined
  let narrow: Stage | undefined
  let score = -Infinity

  // Start with a three-quarter view across the parked car. Try the opposite
  // curb, the ends of the car, then slide the conversation down the street.
  for (const slide of [0, 2.3, -2.3, 4.6, -4.6]) {
    if (Math.abs(slide) > 4 && best) break
    for (const turn of [0.41, -0.41, 0.5, -0.5, 1, 0, 0.75, -0.75, 0.25, -0.25]) {
      const angle = base + side * Math.PI * turn
      const front = new Vector3(Math.sin(angle), 0, Math.cos(angle))
      const right = new Vector3(front.z, 0, -front.x)
      const center = new Vector3(origin.x, ground, origin.z)
      center.addScaledVector(right, slide + (driving ? side * 0.58 : 0))

      // Project the chassis onto the stage axes. Reserve the whole cast line,
      // including a step backwards, even before the physics world has ticked.
      const c = Math.abs(Math.cos(angle - car.yaw))
      const s = Math.abs(Math.sin(angle - car.yaw))
      const dx = car.x - center.x,
        dz = car.z - center.z
      const across = Math.abs(dx * right.x + dz * right.z)
      const ahead = dx * front.x + dz * front.z
      const reach = c * halfLength + s * halfWidth
      if (across < width + c * halfWidth + s * halfLength && ahead - reach < depths[0] + 0.35) {
        const offset = Math.max(0, ahead + reach + 1.25)
        if (!driving && offset > 3) continue
        center.addScaledVector(front, offset)
      }
      if (!pop.visible(pose, center)) continue

      const rotation = { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) }
      // Keep the hidden walker's capsule out of this query. Traffic, walls,
      // cones and barrels still disqualify a position along the dolly path.
      const blocked = (middle: Vector3, box: R.Cuboid) =>
        pop.world.intersectionWithShape(
          middle,
          rotation,
          box,
          undefined,
          undefined,
          undefined,
          undefined,
          (collider) => collider.shapeType() !== R.ShapeType.Capsule,
        )
      for (const depth of depths) {
        if (depth <= score) break
        const half = (depth + 0.25 + 0.95) / 2
        const middle = center.clone().addScaledVector(front, half - 0.95)
        middle.y = 1.64
        if (blocked(middle, new R.Cuboid(width, 1.56, half))) continue
        // An otherwise clear spot with a passing extra is a last resort.
        // Keep looking for a shorter path or reverse angle without bystanders.
        const occupied = crowd.some((p) => {
          const x = p.x - middle.x,
            z = p.z - middle.z
          return (
            Math.abs(x * right.x + z * right.z) < width + 0.3 &&
            Math.abs(x * front.x + z * front.z) < half + 0.3
          )
        })
        const rank = occupied ? depth - 6 : depth
        if (rank > score) {
          best = { center, right, front, depth, marks: [] }
          score = rank
          if (score === depths[0]) return marks(best, count, span)
        }
        if (!occupied) break
      }
      if (!best && !narrow) {
        // Keep a narrow backup in case no angle clears the entire crane path.
        // Check the cast line and the view through its centre independently.
        const left = center.clone().addScaledVector(right, -span - 0.5)
        const end = center.clone().addScaledVector(right, span + 0.5)
        const lens = center.clone().addScaledVector(front, 1.8)
        const cast = new Vector3(center.x, 1.08, center.z)
        if (
          !blocked(cast, new R.Cuboid(span + 0.5, 1, 0.95)) &&
          pop.visible(left, lens) &&
          pop.visible(end, lens)
        )
          narrow = { center, right, front, depth: 1.6, marks: [] }
      }
    }
  }

  // A boxed-in vehicle may leave no full camera corridor. Preserve at least
  // the clearance from its doors instead of placing a performer in its cabin.
  best ??= narrow
  if (!best) {
    const front = new Vector3(side * Math.cos(base), 0, -side * Math.sin(base))
    const right = new Vector3(front.z, 0, -front.x)
    const center = byCar
      ? new Vector3(car.x, ground, car.z).addScaledVector(front, halfWidth + 1.25)
      : new Vector3(pose.x, ground, pose.z)
    best = { center, right, front, depth: 1.6, marks: [] }
  }
  return marks(best, count, span)
}
