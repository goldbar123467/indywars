import { start, circle } from '../gameplay/drive'
export const views = {
  drive: { label: 'Meridian Street', pose: start, eye: null, target: null },
  circle_noon: { label: 'Monument Circle', pose: circle, eye: [66, 108, 102], target: [0, 18, 0] },
  curve: {
    label: 'Roundabout',
    pose: { x: 57.45, z: 14, yaw: -0.24 },
    eye: [60.55, 2.9, 21.1],
    target: [55.73, 1.69, 11.25],
  },
  mile_square: { label: 'Mile Square', pose: start, eye: [-330, 585, 412], target: [22, 0, -32] },
  meridian: { label: 'The approach', pose: start, eye: [-4.2, 1.52, 134.6], target: [-0.4, 1.8, 124] },
  circle_golden: {
    label: 'West Market Street',
    pose: { x: -59, z: 1, yaw: Math.PI },
    eye: [-100, 4, -3.3],
    target: [5, 32, 4],
  },
}
export type Shot = keyof typeof views
export const isShot = (key: string): key is Shot => Object.hasOwn(views, key)
