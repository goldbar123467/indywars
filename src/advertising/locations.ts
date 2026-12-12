// Projected facade segments from downtown.json. © OpenStreetMap contributors, ODbL 1.0.
// Endpoints are ordered left to right when looking at the building from the street.
type Edge = readonly [number, number, number, number]

function facade([ax, az, bx, bz]: Edge, along: number, depth: number) {
  const yaw = Math.atan2(az - bz, bx - ax)
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  return {
    x: ax + along * cos + depth * sin,
    z: az - along * sin + depth * cos,
    yaw,
  }
}

// Perpendicular mounts follow the projected masonry. Offsets are relative to the real
// doors along the block, preserving their clearance and the panel sightlines at Court.
const west = [-17.75, 141.22, -16.72, 104.44] as const // 340403990
export const blades = [
  { id: 'pork', ...facade([-16.1, 101.43, -14.99, 72.57], 12.1, 0) }, // 340403989
  { id: 'vinyl', ...facade([11.56, 75.11, 11.01, 102.19], 21.7, 0) }, // 340965662
  { id: 'pitfit', ...facade([10.31, 106.35, 9.37, 142.58], 12.2, 0) }, // 340965664
  { id: 'pantry', ...facade(west, 13.3, 0) },
] as const

// Keep the northmost anchor on the block while pulling the south end into the 16:10 view.
const courtScale = 0.88
const court = facade(west, 26.54, 0.91 * courtScale)
export const boards = [
  // Left edge of the housing. Angle and stand-off also determine the steelwork in hardware.py.
  { rack: 'CourtRack', ...court, yaw: court.yaw - 0.52, y: 5.56, scale: courtScale },
  // Washington Street, on the roof between neighboring high-rises. 340965643
  { rack: 'RoofRack', ...facade([30.88, 143.09, 41.79, 143.47], 0.44, -0.45), y: 7.4, scale: 1 },
  // Northwest of the Circle. 339985797
  { rack: 'RoofRack', ...facade([-33.3, -66.01, -10.72, -97.96], 16.5, -1.2), y: 14.8, scale: 1 },
] as const

function wall(id: 'soda' | 'market' | 'pork' | 'vinyl', edge: Edge, width: number, bottom: number) {
  const length = Math.hypot(edge[2] - edge[0], edge[3] - edge[1])
  return { id, width, y: bottom + width / 4, ...facade(edge, length / 2, 0.29) }
}

export const murals = [
  // Keep the Circle's sunburst wall clear. These five faces have brickwork and
  // projecting cornices up to 12.84 m in the streamed street layer.
  wall('soda', [-74.62, 8.98, -99.54, 8.27], 17.8, 13.25), // 340404005
  wall('pork', [72.79, 16.93, 61.68, 43.74], 15.6, 13.25), // 340965638
  wall('market', [77.9, -12, 99.91, -12.78], 14.8, 13.25), // 338986225
  // Side streets off the starting block.
  wall('vinyl', [-93.85, 140.36, -77.27, 140.78], 13.8, 13.25), // 340403995
  wall('pork', [-19.01, 178.67, -60.22, 176.04], 17.2, 13.25), // 340403992
  wall('soda', [209.53, 20.18, 208.81, 46.45], 14, 6.1), // 340965639
  // Mass Ave, Fountain Square, Broad Ripple and the Canal.
  wall('vinyl', [929.73, -900.71, 947.64, -900.32], 13.5, 6), // 203439407
  wall('market', [1571.23, 1809.73, 1571.23, 1856.25], 17, 6.2), // 235996839
  wall('vinyl', [1324.52, -11234.12, 1324.4, -11200.31], 15, 6), // 286016862
  wall('soda', [-584.09, -658.41, -570.58, -658.15], 11.8, 6.4), // 340194650
]
