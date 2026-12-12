import * as T from 'three/webgpu'
import type { Beat, Stage } from './types'

const aim = new T.Vector3()
const delta = new T.Vector3()
const inverse = new T.Quaternion()

// Work in camera space so the nearest actor still fits at oblique angles.
// Leave room above the tallest hairstyle (1.96 m) inside the 7% matte.
function groupLens(camera: T.PerspectiveCamera, stage: Stage, beat: Beat, fov: number) {
  let slope = Math.tan(T.MathUtils.degToRad(fov / 2))
  inverse.copy(camera.quaternion).invert()
  for (let i = 0; i < stage.marks.length; i++) {
    if (beat.shot === 'pair' && i !== beat.speaker && i !== beat.partner) continue
    delta.subVectors(stage.marks[i], camera.position)
    delta.y += 1.98
    delta.applyQuaternion(inverse)
    const distance = Math.max(0.5, -delta.z - 0.1)
    slope = Math.max(
      slope,
      delta.y / (0.78 * distance),
      (Math.abs(delta.x) + 0.39) / (0.91 * camera.aspect * distance),
    )
  }
  return slope
}

/** Sample an absolute mission beat. No camera history survives a cut, pause or retry. */
export function frame(camera: T.PerspectiveCamera, stage: Stage, beat: Beat, reduceMotion: boolean): void {
  const { center, right, front, marks, depth } = stage
  const { shot, side } = beat
  const t = reduceMotion ? 0.5 : T.MathUtils.smoothstep(beat.progress, 0, 1)
  const speaker = marks[beat.speaker]
  const partner = marks[beat.partner] ?? speaker
  const eye = camera.position
  let slope: number

  if (shot === 'single' || shot === 'reaction' || shot === 'shoulder') {
    const reaction = shot === 'reaction'
    const shoulder = shot === 'shoulder' && speaker !== partner
    const subject = reaction ? partner : speaker
    const other = reaction ? speaker : partner
    const toward = Math.sign(delta.subVectors(other, subject).dot(right)) || side * 0.35
    const drop = reaction ? 0 : (beat.drop ?? 0)
    let halfHeight: number

    if (shoulder) {
      // Skim the listener's near shoulder. Step farther out on a curved
      // three-person line so the foreground head doesn't eclipse the speaker.
      const stagger = Math.max(0, delta.dot(front))
      eye.copy(other).addScaledVector(right, toward * (0.7 - 0.08 * t))
      eye.addScaledVector(front, 0.61 + 0.08 * t + stagger * 0.87)
      eye.y += 1.55 + 0.06 * side
      halfHeight = 0.75 - 0.06 * t
    } else {
      // A diagonal dolly for a speaker, a short counter-arc for a listener.
      const lateral = reaction ? 1.03 + 0.26 * t : 1.51 - 0.21 * t
      const retreat = reaction ? 2.06 - 0.42 * t : 2.27 - 0.38 * t
      eye.copy(subject).addScaledVector(right, toward * lateral).addScaledVector(front, retreat)
      eye.y += (reaction ? 1.68 : 1.49 + 0.16 * side) - drop * 0.72
      halfHeight = reaction ? 0.64 - 0.06 * t : 0.78 - 0.13 * t
    }
    const distanceOut = delta.subVectors(eye, center).dot(front)
    eye.addScaledVector(front, T.MathUtils.clamp(distanceOut, 0.6, depth) - distanceOut)

    // Shift the optical axis along screen right, not stage right. This keeps
    // looking room consistent across reverse angles and narrow viewports.
    aim.copy(subject)
    aim.y += 1.7 - 0.25 * halfHeight - drop
    const distance = delta.subVectors(eye, aim).length()
    const screenRight = delta.crossVectors(camera.up, delta).normalize()
    const halfWidth = Math.max(0.4, halfHeight * camera.aspect)
    aim.addScaledVector(screenRight, toward * Math.min(halfWidth, 1.3) * (shoulder ? 0.32 : 0.24))
    camera.lookAt(aim)
    slope = halfWidth / (distance * camera.aspect)
  } else {
    let fov: number
    let lateral: number
    let retreat: number
    let height: number
    aim.copy(center)
    switch (shot) {
      case 'pair':
        aim.lerpVectors(speaker, partner, 0.5)
        aim.y += 1.27
        lateral = delta.subVectors(aim, center).dot(right) + side * (0.46 - 0.64 * t)
        retreat = 3.55 - 0.33 * t
        height = 1.39 + 0.15 * t
        fov = 33
        break
      case 'rise':
        aim.y += 1.12
        lateral = side * (0.83 - 0.58 * t)
        retreat = 4.6 - 0.83 * t
        height = 0.56 + 1.37 * t
        fov = 39
        break
      case 'exit':
        aim.y += 1.08
        lateral = side * (0.15 + 0.89 * t)
        retreat = 3.62 + 1.68 * t
        height = 1.54 + 1.49 * t
        fov = 40
        break
      case 'wide':
        aim.y += 1.03
        lateral = side * (1.08 - 1.36 * t)
        retreat = 5.28 - 0.96 * t
        height = 2.22 - 0.81 * t
        fov = 37
        break
    }
    eye.copy(center).addScaledVector(right, lateral).addScaledVector(front, Math.min(retreat, depth))
    eye.y += height
    camera.lookAt(aim)
    slope = groupLens(camera, stage, beat, fov)
  }
  const fov = Math.min(108, T.MathUtils.radToDeg(2 * Math.atan(slope)))
  if (camera.fov !== fov) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
}
