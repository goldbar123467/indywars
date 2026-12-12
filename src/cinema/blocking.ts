import { MathUtils, type Group } from 'three/webgpu'
import { wrap } from '../gameplay/drive'
import { angle, type Point } from '../world/graph'
import type { Cast } from './cast'
import type { Cue, Sequence } from './direction'
import type { Stage } from './types'

const { clamp, lerp, smoothstep } = MathUtils

function eyeline(stage: Stage, actor: number, cue: Cue, front: number) {
  const target = actor === cue.actor ? cue.partner : cue.actor
  if (target === actor) return 0
  return wrap(angle(stage.marks[actor], stage.marks[target]) - front)
}

// Each movement starts and ends at a known mark. Only the animation mixer uses
// frame deltas. A stalled frame cannot shift an entrance onto the next line.
type Performance = {
  cast: Cast
  stage: Stage
  scene: Sequence
  cue: Cue
  previous: Cue
  car: Point
  seconds: number
  emphasis: number
  dt: number
}

export function perform(root: Group, index: number, performance: Performance) {
  const { cast, stage, scene, cue, previous, car, seconds, emphasis, dt } = performance
  const id = scene.cast[index]
  root.visible = cue.start >= scene.entrances[index]
  if (!root.visible) return
  const mark = stage.marks[index]
  root.position.copy(mark)
  const speaking = index === cue.actor
  const addressed = index === cue.partner
  const left = cue.seconds - seconds
  const front = Math.atan2(-stage.front.x, -stage.front.z)
  const gaze = eyeline(stage, index, cue, front)
  const last = eyeline(stage, index, previous, front)
  const turning = smoothstep(seconds, speaking ? 0 : 0.08, speaking ? 0.56 : 0.69)
  let aim = lerp(last, gaze, turning)
  let motion = speaking ? cue.motion : 'idle'
  const pulse = smoothstep(seconds, 0.02, 0.52) * smoothstep(left, 0.04, 0.55)
  const beat = smoothstep(seconds, 0.68, 1.02) * smoothstep(1.42 - seconds, 0, 0.4)
  let nod = addressed && !speaking ? 0.105 * beat : 0
  let shake = 0
  let walking = 0

  // A wave lasts one gesture. Time Dez's sarcastic salute to the end of the line.
  if (motion === 'wave' && (cue.action === 'salute' ? left > 1.52 : seconds > 1.42)) motion = 'talk'
  if (motion === 'phone') aim *= 1 - pulse * 0.66
  if (motion === 'dance') aim *= 1 - pulse * 0.45
  if ((cue.action === 'arrive' && id === 'dez') || (cue.action === 'join' && speaking)) {
    const step = smoothstep(seconds, 0, 0.54)
    const inward = Math.sign(gaze)
    root.position.addScaledVector(stage.front, -0.37 * (1 - step))
    root.position.addScaledVector(stage.right, -inward * 0.18 * (1 - step))
    aim = lerp(inward * 0.48, gaze, step)
    if (seconds < 0.42) motion = 'walk'
  }
  switch (cue.action) {
    case 'broadcast':
      if (speaking) aim *= 1 - pulse * 0.94
      break
    case 'inspect':
      if (speaking || addressed) {
        const delay = speaking ? 0 : 0.32
        nod = 0.31 * smoothstep(seconds - delay, 0, 0.43) * smoothstep(left, 0.38, 1.38)
      }
      break
    case 'watch': {
      const progress = smoothstep(seconds, 0.2, cue.seconds - 0.35)
      const follow = speaking ? pulse : pulse * smoothstep(seconds, 0.32, 0.69)
      aim = lerp(aim, scene.side * lerp(-0.75, 1.12, progress), follow)
      break
    }
    case 'doubt':
      if (speaking) shake = 0.16 * Math.sin(seconds * 10) * pulse * smoothstep(1.68 - seconds, 0, 0.5)
      break
    case 'flinch':
      aim *= 1 - 0.48 * beat
      nod = -0.13 * beat
      break
    case 'admit':
      if (speaking) {
        const avoid = pulse * smoothstep(left, 0.6, cue.seconds * 0.65)
        aim *= 1 - 0.77 * avoid
        nod = 0.22 * avoid
      }
      break
    case 'car':
    case 'depart': {
      const bearing = wrap(angle(mark, car) - front)
      // For a car behind the cast, pivot through the conversation axis.
      const turn = gaze + wrap(bearing - gaze)
      if (cue.action === 'car') {
        aim = lerp(aim, clamp(turn, -2.05, 2.05), pulse * smoothstep(seconds, 0.58, 1.5))
        nod += pulse * 0.12
      } else if (id === 'dez') {
        walking = smoothstep(1.32 - left, 0, 0.88)
        aim = lerp(aim, turn, walking)
        if (left < 0.48) {
          motion = 'walk'
          const travel = smoothstep(0.48 - left, 0, 0.5) * 0.37
          root.position.x -= Math.sin(front + turn) * travel
          root.position.z -= Math.cos(front + turn) * travel
        }
      }
      break
    }
    case 'answer':
      if (addressed && seconds > 0.55) motion = 'phone'
      break
  }

  // Open the shoulders toward the camera and finish the turn with the neck.
  const body = aim * lerp(0.58, 1, walking)
  root.rotation.y = front + body
  const look = clamp(aim * 0.88 - body + shake, -0.6, 0.6)
  cast.animate(id, motion, dt, look, speaking ? emphasis : 0, nod)
}
