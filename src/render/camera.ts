import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { wrap, type Pose } from '../gameplay/drive'
import type { Car } from '../physics/car'
import { views, type Shot } from '../debug/bookmarks'
import type { Graphics } from './options'

export function cameraRig(canvas: HTMLCanvasElement, state: Graphics) {
  const camera = new T.PerspectiveCamera(state.fov, 1, 0.16, 4700)
  camera.rotation.order = 'YXZ'
  const center = new T.Vector3(),
    wish = new T.Vector3(),
    offset = new T.Vector3()
  const keys = new Set<string>()
  let dragging = false,
    follow = 0,
    arm = 0,
    lastSpeed = 0,
    shake = 0,
    wasWalking = false
  function photo(on: boolean) {
    state.photo = on
    dragging = false
    keys.clear()
  }
  window.addEventListener('keydown', (e) => {
    if (state.photo && !(e.target instanceof HTMLInputElement)) keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    keys.clear()
    dragging = false
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (!state.photo || e.button !== 0) return
    dragging = true
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('lostpointercapture', () => {
    dragging = false
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!state.photo || (!dragging && document.pointerLockElement !== canvas)) return
    camera.rotation.y -= e.movementX * 0.003
    camera.rotation.x = T.MathUtils.clamp(camera.rotation.x - e.movementY * 0.003, -1.52, 1.52)
  })
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  function freeCamera(dt: number) {
    wish.set(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW')).applyQuaternion(camera.quaternion)
    wish.y += axis('KeyE', 'KeyQ')
    const speed = keys.has('ShiftLeft') ? 24 : keys.has('ControlLeft') ? 1.4 : 7
    camera.position.addScaledVector(wish.normalize(), dt * speed)
    camera.position.sub(center).clampLength(0, state.radius).add(center)
    camera.position.y = Math.max(0.22, camera.position.y)
  }
  function update(p: Pose, driver: Car, shot: Shot, orbit: number, dt: number, snap: boolean) {
    const { x, z, yaw } = p,
      { eye, target } = views[shot],
      { onFoot, aiming, height } = state
    center.set(x, height + 1.45, z)
    const speed = Math.abs(driver.speed)
    const kick = onFoot || state.reduceMotion || eye || state.photo ? 0 : Math.min(speed * 0.27, 13)
    const fov = state.fov + kick - (aiming && onFoot && !state.photo ? 14 : 0)
    const next = state.photo || snap ? fov : T.MathUtils.damp(camera.fov, fov, 10, dt)
    if (Math.abs(camera.fov - next) > 0.002) {
      camera.fov = next
      camera.updateProjectionMatrix()
    }
    if (state.photo) return freeCamera(dt)
    if (eye && target) {
      camera.position.fromArray(eye)
      camera.lookAt(target[0], target[1], target[2])
      return
    }
    snap ||= onFoot !== wasWalking
    wasWalking = onFoot
    follow = snap || onFoot ? yaw : follow + wrap(yaw - follow) * (1 - Math.exp(-dt * 9))
    const angle = follow + orbit
    const d = onFoot ? (aiming ? 2.15 : 4.48) : 7.34 + Math.min(1.18, speed * 0.043)
    const shoulder = onFoot ? (aiming ? 0.59 : 0.36) : 0
    const elevation = T.MathUtils.clamp(
      (onFoot ? (aiming ? 0.035 : 0.16) : 0.19) - state.pitch,
      -0.68,
      1.12,
    )
    const extent = d * Math.cos(elevation)
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    center.y = height + (onFoot ? (aiming ? 1.57 : 1.34) : 1.42)
    offset.set(sin * extent + cos * shoulder, Math.sin(elevation) * d, cos * extent - sin * shoulder)
    offset.y = Math.max(0.28 - center.y, offset.y)
    const length = offset.length()
    offset.normalize()
    // Only fixed colliders may shorten the follow arm. The driver's own body is dynamic.
    const hit = driver.world.castRay(
      new R.Ray(center, offset),
      length + 0.38,
      true,
      R.QueryFilterFlags.ONLY_FIXED,
    )
    const targetArm = hit ? Math.max(0.25, hit.timeOfImpact - 0.38) : length
    arm = snap || targetArm < arm ? targetArm : T.MathUtils.damp(arm, targetArm, 10, dt)
    camera.position.copy(center).addScaledVector(offset, arm)
    const lead = onFoot ? (aiming ? 18 : 4) : (4 * arm) / length
    if (onFoot) {
      const h = (shoulder * arm) / length
      camera.lookAt(
        x - sin * lead + cos * h,
        center.y + lead * Math.tan(state.pitch - (aiming ? 0.035 : 0.06)),
        z - cos * lead - sin * h,
      )
    } else {
      camera.lookAt(x - sin * lead, height + 0.76 + arm / length + state.pitch * lead, z - cos * lead)
    }
    shake =
      snap || state.reduceMotion || onFoot
        ? 0
        : Math.max(
            shake * Math.exp(-11 * dt),
            Math.min(0.032, Math.max(0, lastSpeed - speed - 2.4) * 0.0025),
          )
    lastSpeed = speed
    if (shake > 0.0001) {
      camera.rotateX(shake * Math.sin(performance.now() * 0.09))
      camera.rotateZ(shake * 0.58 * Math.sin(performance.now() * 0.061))
    }
  }
  return { camera, photo, update }
}
