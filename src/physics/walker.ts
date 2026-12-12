import R from '@dimforge/rapier3d-compat'
import type { Drive } from '../core/input'
import { STEP } from './car'
import { start, type Pose, wrap } from '../gameplay/drive'
export class Walker {
  body: R.RigidBody
  shape: R.Collider
  kcc: R.KinematicCharacterController
  pose: Pose = { ...start }
  previous: Pose = { ...start }
  heading = 0
  y = 0
  vy = 0
  stamina = 100
  grounded = false
  speed = 0
  landed = 0
  water = 0
  action = ''
  actionTime = 0
  jump = false
  constructor(readonly world: R.World) {
    this.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    this.shape = world.createCollider(R.ColliderDesc.capsule(0.57, 0.305), this.body)
    this.kcc = world.createCharacterController(0.016)
    this.kcc.enableAutostep(0.36, 0.18, false)
    this.kcc.enableSnapToGround(0.27)
    this.kcc.setApplyImpulsesToDynamicBodies(true)
    this.kcc.setCharacterMass(78)
    this.body.setEnabled(false)
  }
  place(p: Pose) {
    this.pose = { ...p }
    this.previous = { ...p }
    this.heading = p.yaw
    this.vy = this.speed = 0
    this.y = 0.04
    this.body.setEnabled(true)
    this.body.setTranslation({ x: p.x, y: 0.915, z: p.z }, true)
    this.body.setNextKinematicTranslation({ x: p.x, y: 0.915, z: p.z })
    this.jump = false
    this.actionTime = 0
  }
  play(name: string, seconds: number) {
    this.action = name
    this.actionTime = seconds
  }
  get animation() {
    if (this.actionTime > 0) return this.action
    if (this.water > 0.58) return 'swim'
    if (!this.grounded && !this.water) return this.vy > 0 ? 'jump' : 'fall'
    if (this.landed > 0) return 'land'
    return this.speed > 5 ? 'sprint' : this.speed > 2.4 ? 'jog' : this.speed > 0.35 ? 'walk' : 'idle'
  }
  step(control: Drive, heading: number, sprint: boolean, walk: boolean, aim: boolean, water: number) {
    const { steer, throttle } = control
    this.actionTime -= STEP
    this.landed -= STEP
    this.heading = heading
    this.water = water
    const mag = Math.hypot(steer, throttle)
    const running = sprint && mag > 0 && this.stamina > 1 && !water && !aim
    this.stamina = Math.min(100, Math.max(0, this.stamina + (running ? -11 : 7) * STEP))
    const speed = water ? 1.8 : walk || aim ? 1.7 : running ? 7.3 : 4.2
    const desired = mag > 0 ? heading + Math.atan2(steer, throttle) : this.pose.yaw
    const yaw = this.pose.yaw + wrap((aim ? heading : desired) - this.pose.yaw) * 0.26
    this.speed += (speed * Math.min(mag, 1) - this.speed) * 0.28
    if (this.jump && this.grounded && !water) {
      this.vy = 7.1
      this.play('jump_start', 0.14)
      const ray = new R.Ray(
        { x: this.pose.x, y: 1, z: this.pose.z },
        { x: -Math.sin(desired), y: 0, z: -Math.cos(desired) },
      )
      const hit = this.world.castRay(ray, 0.9, true, R.QueryFilterFlags.EXCLUDE_KINEMATIC)
      if (hit) {
        ray.origin.y = 1.26
        if (!this.world.castRay(ray, 1.2, true, R.QueryFilterFlags.EXCLUDE_KINEMATIC)) {
          this.vy = 7.6
          this.play('vault', 0.62)
          this.speed = Math.max(this.speed, 3)
        }
      }
    }
    this.jump = false
    this.vy = Math.max(-22, this.vy - 18 * STEP)
    const delta = {
      x: -Math.sin(desired) * this.speed * STEP,
      y: this.vy * STEP,
      z: -Math.cos(desired) * this.speed * STEP,
    }
    this.kcc.computeColliderMovement(
      this.shape,
      delta,
      undefined,
      undefined,
      (c) => c.handle !== this.shape.handle,
    )
    const d = this.kcc.computedMovement(),
      p = this.body.translation()
    const next = { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }
    this.body.setNextKinematicTranslation(next)
    this.grounded = this.kcc.computedGrounded()
    if (this.grounded && this.vy < 0) {
      if (this.vy < -4) this.landed = 0.14
      this.vy = 0
    }
    this.previous = this.pose
    this.pose = { x: next.x, z: next.z, yaw }
    this.y = next.y - 0.875 - water * 0.95
  }
}
