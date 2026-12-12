import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'

export type Mix = {
  ctx: AudioContext
  game: Game
  street: GainNode
  voices: GainNode
  inside: GainNode
  noise: AudioBuffer
  random: () => number
}

export type Frame = {
  now: number
  dt: number
  x: number
  z: number
  pan: (x: number, z: number) => number
  wet: boolean
  daylight: number
  room: string
  onFoot: boolean
  settings: Settings
}

export const clamp = (value: number) => Math.max(0, Math.min(1, value))

export function gain(to: AudioNode, level = 0) {
  const node = to.context.createGain()
  node.gain.value = level
  node.connect(to)
  return node
}

export function stereo(to: AudioNode, pan = 0) {
  const node = to.context.createStereoPanner()
  node.pan.value = pan
  node.connect(to)
  return node
}

export function smooth(param: AudioParam, value: number, now: number, tau = 0.065) {
  param.setTargetAtTime(value, now, tau)
}

// Project the source onto the camera's right axis. Listen at the character,
// so orbiting the camera can't move the listener through a passing car.
export function panning(x: number, z: number, rightX: number, rightZ: number) {
  return (sx: number, sz: number) => {
    const dx = sx - x,
      dz = sz - z
    return (0.88 * (dx * rightX + dz * rightZ)) / Math.sqrt(1 + dx * dx + dz * dz)
  }
}
