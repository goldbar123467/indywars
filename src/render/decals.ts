import * as T from 'three/webgpu'
import { smoothstep, uv, vec3 } from 'three/tsl'
import type { Car } from '../physics/car'
import type { Pose } from '../gameplay/drive'
import type { Graphics } from './options'

export function roadDecals(scene: T.Scene, state: Graphics) {
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const matrix = new T.Matrix4()
  const scale = new T.Vector3()
  const stamp = (capacity: number, oil: boolean) => {
    const material = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    const p = uv().sub(0.5)
    const edge = p.y.mul(22).sin().mul(0.032).add(p.x.mul(39).cos().mul(0.019))
    material.colorNode = oil ? vec3(0.007, 0.015, 0.025) : vec3(0.004)
    material.opacityNode = oil
      ? smoothstep(0.29, 0.45, p.length().add(edge)).oneMinus().mul(0.81)
      : smoothstep(0.375, 0.495, p.x.abs()).oneMinus().mul(p.x.mul(24).cos().mul(0.08).add(0.49))
    const marks = new T.InstancedMesh(plane, material, capacity)
    marks.count = 0
    marks.frustumCulled = false
    marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(marks)
    let slot = 0
    return (x: number, z: number, yaw: number, width: number, length: number) => {
      matrix
        .makeRotationY(yaw)
        .scale(scale.set(width, 1, length))
        .setPosition(x, 0.029, z)
      marks.setMatrixAt(slot, matrix)
      marks.count = Math.min(capacity, marks.count + 1)
      marks.instanceMatrix.addUpdateRange(slot * 16, 16)
      marks.instanceMatrix.needsUpdate = true
      slot = (slot + 1) % capacity
    }
  }
  const tire = stamp(800, false),
    leak = stamp(28, true)
  const last = [new T.Vector2(), new T.Vector2()]
  let active = false,
    nextLeak = 0
  return (p: Pose, car: Car, snap: boolean, clock: number) => {
    if (snap || state.onFoot || state.photo || car.elevation > 0.08) {
      active = false
      return
    }
    if (car.hp < 28 && clock > nextLeak) {
      leak(p.x, p.z, p.yaw, 0.86, 1.27)
      nextLeak = clock + 1.4
    }
    if (
      Math.abs(car.speed) < 4 ||
      (!car.handbrake && car.slip < 2.8 && !(car.braking && Math.abs(car.speed) > 14))
    ) {
      active = false
      return
    }
    const sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw)
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -0.88 : 0.88
      const x = p.x + 1.29 * sin + side * cos,
        z = p.z + 1.29 * cos - side * sin
      const prev = last[i],
        dx = x - prev.x,
        dz = z - prev.y
      const d = Math.hypot(dx, dz)
      if (active && d < 0.16) continue
      if (active && d < 3)
        tire((prev.x + x) * 0.5, (prev.y + z) * 0.5, Math.atan2(dx, dz), 0.264, d + 0.028)
      prev.set(x, z)
    }
    active = true
  }
}
