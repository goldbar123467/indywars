import { start, circle } from '../gameplay/drive'
export const views = {
  title: {
    label: 'Opening grid',
    pose: { x: 3.8, z: 59.3, yaw: -1.47 },
    eye: [9.4, 1.22, 62.9],
    target: [3.4, 1.42, 60.88],
  },
  circle_night_rain: {
    label: 'Circle after dark',
    pose: { x: 57.45, z: 14, yaw: -0.24 },
    eye: [63, 1.8, 20],
    target: [52, 3, 8],
  },
  massave_dusk: {
    label: 'Mass Ave',
    pose: { x: 942, z: -878, yaw: -0.85 },
    eye: [934.8, 2.6, -875],
    target: [943, 4.05, -886],
  },
  fountainsq_morning: {
    label: 'Fountain Square',
    pose: { x: 1530, z: 1820, yaw: 0 },
    eye: [1545, 6, 1833],
    target: [1525, 3.8, 1817],
  },
  oval_golden: {
    label: 'The Oval',
    pose: { x: -6914.81, z: -2737.75, yaw: Math.PI },
    eye: [-6910.3, 1.9, -2745],
    target: [-6917, 2.35, -2729],
  },
  canal_night: {
    label: 'The Canal',
    pose: { x: -601, z: -620, yaw: 0 },
    eye: [-609, 4, -677],
    target: [-592, 6, -613],
  },
  highway_storm: {
    label: 'Inner loop',
    pose: { x: 1200, z: -780, yaw: 0 },
    eye: [1255, 134, -645],
    target: [1130, 10, -760],
  },
  broadripple_snow: {
    label: 'Broad Ripple',
    pose: { x: 1288.46, z: -11246.35, yaw: -Math.PI / 2 },
    eye: [1281, 2.25, -11250],
    target: [1294, 2.75, -11244],
  },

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
