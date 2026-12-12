import { get, set } from 'idb-keyval'
import type { Pose } from '../gameplay/drive'
type Snapshot = { version: 1; car: Pose }
export function migrate(raw: unknown): Snapshot | null {
  if (!raw || typeof raw !== 'object' || !('version' in raw)) return null
  const data = raw.version === 0 ? raw : raw.version === 1 && 'car' in raw ? raw.car : null
  if (!data || typeof data !== 'object' || !('x' in data && 'z' in data && 'yaw' in data)) return null
  const { x, z, yaw } = data
  if (
    typeof x !== 'number' ||
    typeof z !== 'number' ||
    typeof yaw !== 'number' ||
    ![x, z, yaw].every(Number.isFinite) ||
    Math.max(Math.abs(x), Math.abs(z)) > 1000
  )
    return null
  return { version: 1, car: { x, z, yaw } }
}
export const storePose = (car: Pose) => set('cc:position', { version: 1, car })
export const loadPose = async () => migrate(await get('cc:position'))?.car
