export type Pose = { x: number; z: number; yaw: number }
export const start: Pose = { x: -0.6, z: 128, yaw: -0.029 }
export const circle: Pose = { x: 59, z: 0, yaw: 0 }
export function wrap(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + wrap(b.yaw - a.yaw) * t }
}
export function route(p: Pose, speed: number) {
  const phi = Math.atan2(-p.z, p.x) + 0.255
  const heading = Math.atan2(p.x - 59 * Math.cos(phi), p.z + 59 * Math.sin(phi))
  return {
    throttle: Math.max(0, Math.min(1, (13.7 - speed) * 0.7)),
    steer: Math.max(-1, Math.min(1, wrap(heading - p.yaw) * 1.64)),
    brake: false,
  }
}
