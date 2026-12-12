import R from '@dimforge/rapier3d-compat'
import { MathUtils, Vector3 } from 'three/webgpu'
import type { Game } from '../gameplay/game'
import type { View } from '../render/view'

const identity = { x: 0, y: 0, z: 0, w: 1 }

export class HomeCamera {
  private readonly eye = new Vector3()
  private readonly direction = new Vector3()
  private readonly lens = new R.Ball(0.24)
  private arm = 0
  private last = 0
  private upstairs = false

  constructor(
    private readonly view: View,
    private readonly game: Game,
  ) {}

  update(inside: boolean, garage: boolean): void {
    const { camera, state } = this.view
    const { walker, driving, transition, world } = this.game
    if ((!inside && !garage) || driving || transition || state.photo || state.title) {
      this.last = 0
      return
    }

    // Keep the rig's yaw, pitch, shoulder and zoom. Sweep from eye height so
    // a fully compressed arm gives a first-person view against a wall.
    this.eye.set(walker.pose.x, walker.y + 1.64, walker.pose.z)
    this.direction.subVectors(camera.position, this.eye)
    const distance = this.direction.length()
    if (distance > 5 || distance < 0.001) {
      this.last = 0
      return
    }
    this.direction.normalize()
    const limit = Math.min(distance, inside ? 2.95 : 3.65)
    const hit = world.castShape(
      this.eye,
      identity,
      this.direction,
      this.lens,
      0.015,
      limit,
      false,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      walker.shape,
    )
    const clearance = hit ? Math.max(0, hit.time_of_impact - 0.05) : limit
    const target = clearance * MathUtils.smoothstep(clearance, 0.52, 1.05)
    const now = performance.now()
    const dt = (now - this.last) / 1000
    // Retract immediately. Ease back out after crossing doors or passing the car.
    const snap = !this.last || dt > 0.2 || this.upstairs !== inside || this.arm > target
    this.arm = snap ? target : MathUtils.damp(this.arm, target, 10, dt)
    this.last = now
    this.upstairs = inside
    camera.position.copy(this.eye).addScaledVector(this.direction, this.arm)
  }
}
