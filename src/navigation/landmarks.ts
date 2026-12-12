import type { Point } from '../world/graph'

export type Landmark = Point & { id: string; name: string }

// Exterior approaches in world metres (+X east, +Z south), from blender/sites
// and data/osm/sites/landmarks.json. © OpenStreetMap contributors (ODbL).
// Tile centres can fall between buildings or inside a solid fountain.
export const landmarks: Landmark[] = [
  { id: 'airport', name: 'Crosswind Airport', x: -12003, z: 5999 },
  { id: 'observatory', name: 'Lake Road Observatory', x: -1141, z: -8094 },
  { id: 'fieldhouse', name: 'Redbrick University Fieldhouse', x: -787, z: -8309 },
  { id: 'fairgrounds', name: 'Ribbon Mile Fairgrounds', x: 2098, z: -6445 },
  { id: 'museum', name: 'Riverbend Museum', x: -2294, z: -6363 },
  { id: 'gardens', name: 'Sunken Gardens', x: 1367, z: 4030 },
]
