import R from '@dimforge/rapier3d-compat'
import tuning from '../gameplay/vehicles.json'
export type Model = keyof typeof tuning
export const models = Object.keys(tuning) as Model[]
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
  handbrake = false
  gear = 1
  model: Model = 'coupe'
  engine = 0
  tires = 0
  brakes = 0
  hp = 100
  bounce = 0
  impact = 0
  pitch = 0
  roll = 0
  elevation = 0
  airSpeed = 0
  slip = 0
  wet = false
  disabled = false
  horn = 0
  lights = false
  rpm = 950
  configure(name: Model, proxy: Bounds) {
    this.model = name
    const data = tuning[name],
      c = this.body.collider(0)
    const h = proxy.max.map((v, i) => (v - proxy.min[i]) / 2)
    c.setShape(new R.Cuboid(h[0], h[1], h[2]))
    c.setTranslationWrtParent({
      x: proxy.min[0] + h[0],
      y: proxy.min[1] + h[1] - hubHeight,
      z: proxy.min[2] + h[2],
    })
    c.setMass(data.mass)
    for (let i = 0; i < 4; i++) {
      this.controller.setWheelChassisConnectionPointCs(i, {
        x: (i % 2 ? 1 : -1) * h[0] * 0.92,
        y: -0.07,
        z: (i < 2 ? -1 : 1) * h[2] * 0.63,
      })
      this.controller.setWheelSuspensionStiffness(i, data.suspension)
    }
  }
  recover() {
    this.reset(this.pose)
    this.body.setEnabled(true)
  }
  jump(velocity: number) {
    if (this.elevation < 0.05) this.airSpeed = velocity
  }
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
    this.impact = this.elevation = this.airSpeed = this.slip = this.pitch = this.roll = this.bounce = 0
    this.braking = this.handbrake = false
    this.body.setTranslation({ x: p.x, y: hubHeight + 0.015, z: p.z }, true)
    this.body.setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }, true)
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }
  step({ steer, throttle, brake, handbrake = false }: Drive) {
    const data = tuning[this.model],
      v = this.controller
    const speed = Math.abs(this.speed)
    this.horn = Math.max(0, this.horn - STEP)
    const stopping = throttle * this.speed < -0.7
    this.braking = brake || stopping || handbrake
    this.handbrake = handbrake
    const gears = data.gears
    this.gear = 1 + gears.filter((limit) => speed > limit).length
    this.gear = Math.min(this.gear, gears.length)
    const lower = gears[this.gear - 2] || 0
    const ratio = Math.max(0, Math.min(1, (speed - lower) / (gears[this.gear - 1] - lower)))
    this.rpm +=
      ((this.gear === 1 ? 870 : 2700) +
        ratio * (this.gear === 1 ? 5650 : 3700) +
        Math.abs(throttle) * 420 -
        this.rpm) *
      0.14
    this.steer += (steer * (0.55 / (1 + speed * 0.076)) * (handbrake ? 1.3 : 1) - this.steer) * 0.14
    const torque = data.torque[Math.min(3, Math.floor(ratio * 4))]
    const maxSpeed = throttle > 0 ? data.top * (1 + 0.08 * this.engine) : 13
    const power = (1 + 0.15 * this.engine) * Math.max(0.45, this.hp / 75 > 1 ? 1 : this.hp / 75)
    const force =
      this.braking || this.hp === 0 || this.elevation > 0.05
        ? 0
        : throttle *
          (throttle > 0 ? torque : torque * 0.63) *
          power *
          Math.max(0, 1 - (speed / maxSpeed) ** 4)
    for (let i = 0; i < 4; i++) {
      const skid = handbrake && i >= 2
      v.setWheelFrictionSlip(
        i,
        data.grip * (this.wet ? 0.78 : 1) * (1 + 0.13 * this.tires) * (skid ? data.drift : 1),
      )
      v.setWheelSideFrictionStiffness(i, skid ? 0.23 : 1)
      v.setWheelSteering(i, i < 2 ? this.steer : 0)
      v.setWheelEngineForce(i, force)
      v.setWheelBrake(
        i,
        ((brake ? 117 : stopping ? 74 : handbrake ? (i < 2 ? 35 : 128) : throttle === 0 ? 4 : 0) *
          (1 + this.brakes * 0.18) *
          data.mass) /
          1180,
      )
    }
    if (handbrake && speed > 4 && steer)
      this.body.setAngvel(
        { x: 0, y: this.body.angvel().y * 0.91 + 0.18 * steer * Math.sign(this.speed), z: 0 },
        true,
      )
    v.updateVehicle(STEP, R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC)
    this.world.step()
    const { x, z } = this.body.translation(),
      q = this.body.rotation(),
      vel = this.body.linvel()
    const yaw = 2 * Math.atan2(q.y, q.w)
    this.previous = this.pose
    this.pose = { x, z, yaw }
    const next = -vel.x * Math.sin(yaw) - vel.z * Math.cos(yaw)
    this.impact = Math.max(0, speed - Math.abs(next) - 0.9)
    this.slip = Math.abs(vel.x * Math.cos(yaw) - vel.z * Math.sin(yaw))
    this.pitch += (Math.max(-0.065, Math.min(0.065, (next - this.speed) * 0.24)) - this.pitch) * 0.13
    this.roll += (-Math.max(-0.086, Math.min(0.086, this.steer * this.speed * 0.027)) - this.roll) * 0.16
    this.speed = next
    this.bounce *= 0.83
    this.airSpeed -= 15 * STEP
    this.elevation += this.airSpeed * STEP
    if (this.elevation <= 0) {
      if (this.airSpeed < -3) this.bounce = 0.15
      this.elevation = this.airSpeed = 0
    }
    if (
      this.body.rotation().w ** 2 + this.body.rotation().y ** 2 < 0.4 ||
      this.body.translation().y < -3
    )
      this.recover()
    this.spin -= (this.speed * STEP) / 0.352
  }
}
