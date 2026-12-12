import R from '@dimforge/rapier3d-compat'
import type { Drive } from '../core/input'
import { start, type Pose } from '../gameplay/drive'
export const STEP = 1 / 60
export type Bounds = { name: string; min: number[]; max: number[] }
export function box({ min, max }: Bounds, dy = 0) {
  const half = max.map((m, i) => (m - min[i]) * 0.5)
  return R.ColliderDesc.cuboid(half[0], half[1], half[2]).setTranslation(
    min[0] + half[0],
    min[1] + half[1] + dy,
    min[2] + half[2],
  )
}
const hubHeight = 0.686
export class Car {
  body: R.RigidBody
  controller: R.DynamicRayCastVehicleController
  pose: Pose = { ...start }
  previous: Pose = { ...start }
  speed = 0
  steer = 0
  spin = 0
  braking = false
  constructor(
    readonly world: R.World,
    proxy: Bounds,
  ) {
    world.timestep = STEP
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setLinearDamping(0.16)
        .setAngularDamping(1.2)
        .enabledRotations(false, true, false)
        .setCanSleep(false)
        .setCcdEnabled(true),
    )
    world.createCollider(
      box(proxy, -hubHeight).setMass(1180).setFriction(0.1).setRestitution(0.15),
      this.body,
    )
    const v = (this.controller = world.createVehicleController(this.body))
    v.indexUpAxis = 1
    v.setIndexForwardAxis = 2
    for (let i = 0; i < 4; i++) {
      v.addWheel(
        { x: i % 2 ? 0.91 : -0.91, y: -0.07, z: i < 2 ? -1.39 : 1.39 },
        { x: 0, y: -1, z: 0 },
        { x: 1, y: 0, z: 0 },
        0.34,
        0.352,
      )
      v.setWheelSuspensionStiffness(i, 33)
      v.setWheelSuspensionCompression(i, 4.6)
      v.setWheelSuspensionRelaxation(i, 4.2)
      v.setWheelMaxSuspensionTravel(i, 0.19)
      v.setWheelFrictionSlip(i, 3.2)
      v.setWheelSideFrictionStiffness(i, 1)
    }
    this.reset(start)
  }
  reset(p: Pose) {
    this.pose = { ...p }
    this.previous = { ...p }
    this.steer = this.speed = this.spin = 0
    this.body.setTranslation({ x: p.x, y: hubHeight + 0.015, z: p.z }, true)
    this.body.setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }, true)
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }
  step({ steer, throttle, brake }: Drive) {
    const speed = Math.abs(this.speed)
    const stopping = throttle * this.speed < -0.7
    this.braking = brake || stopping
    this.steer += (steer * (0.55 / (1 + speed * 0.076)) - this.steer) * 0.14
    const force =
      brake || stopping
        ? 0
        : throttle *
          (throttle > 0 ? 2420 : 1450) *
          Math.max(0, 1 - (speed / (throttle > 0 ? 46 : 13)) ** 4)
    const v = this.controller
    for (let i = 0; i < 4; i++) {
      v.setWheelSteering(i, i < 2 ? this.steer : 0)
      v.setWheelEngineForce(i, force)
      v.setWheelBrake(i, brake ? 105 : stopping ? 66 : throttle === 0 ? 4 : 0)
    }
    v.updateVehicle(STEP, R.QueryFilterFlags.EXCLUDE_DYNAMIC)
    this.world.step()
    const { x, z } = this.body.translation(),
      q = this.body.rotation(),
      vel = this.body.linvel()
    const yaw = 2 * Math.atan2(q.y, q.w)
    this.previous = this.pose
    this.pose = { x, z, yaw }
    this.speed = -vel.x * Math.sin(yaw) - vel.z * Math.cos(yaw)
    this.spin -= (this.speed * STEP) / 0.352
  }
}
