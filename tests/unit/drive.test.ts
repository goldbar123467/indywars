import R from '@dimforge/rapier3d-compat'
import { beforeAll, expect, it } from 'vitest'
import { Car, box } from '../../src/physics/car'
import { circle, mixPose, route, start } from '../../src/gameplay/drive'
import { idle } from '../../src/core/input'
import { migrate } from '../../src/core/save'
import manifest from '../../public/assets/manifest.json'
beforeAll(async () => {
  await R.init()
})
function make() {
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  world.createCollider(box(manifest.downtown.colliders.find((c) => c.name === 'COL_ground')!))
  return new Car(world, manifest.coupe.colliders[0])
}
it('drives north, turns left, brakes and resets', () => {
  const car = make()
  for (let i = 0; i < 120; i++) car.step({ ...idle, throttle: 1 })
  expect(car.speed).toBeGreaterThan(10)
  expect(car.pose.z).toBeLessThan(start.z - 10)
  for (let i = 0; i < 40; i++) car.step({ ...idle, steer: 1 })
  expect(car.pose.yaw).toBeGreaterThan(0.2)
  for (let i = 0; i < 140; i++) car.step({ ...idle, brake: true })
  expect(Math.abs(car.speed)).toBeLessThan(0.15)
  car.reset(start)
  expect(car.pose).toEqual(start)
  car.world.free()
})
it('completes a 30 second circle with steering and throttle', () => {
  const car = make()
  car.reset(circle)
  let maxError = 0,
    distance = 0
  for (let i = 0; i < 1800; i++) {
    car.step(route(car.pose, car.speed))
    maxError = Math.max(maxError, Math.abs(Math.hypot(car.pose.x, car.pose.z) - 59))
    distance += car.speed / 60
  }
  expect(maxError).toBeLessThan(5)
  expect(distance).toBeGreaterThan(350)
  car.world.free()
})
it('handles the yaw seam', () =>
  expect(Math.abs(mixPose({ ...start, yaw: 3 }, { ...start, yaw: -3 }, 0.5).yaw)).toBeCloseTo(Math.PI))
it('migrates a flat pose and rejects unsupported or invalid saves', () => {
  expect(migrate({ version: 0, ...start })).toEqual({ version: 1, car: start })
  expect(migrate({ version: 1, car: start })?.car).toEqual(start)
  expect(migrate({ version: 2, car: start })).toBeNull()
  expect(migrate({ version: 0, ...start, x: NaN })).toBeNull()
})
