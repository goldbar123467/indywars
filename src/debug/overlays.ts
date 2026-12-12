import * as T from 'three/webgpu'
import type { Game } from '../gameplay/game'
import { along } from '../world/graph'
export class Overlays {
  flags = new Set<string>()
  lines = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.78 }),
  )
  constructor(
    readonly scene: T.Scene,
    readonly game: Game,
  ) {
    scene.add(this.lines)
    this.lines.frustumCulled = false
    this.lines.renderOrder = 999
  }
  toggle(key: string) {
    if (this.flags.has(key)) this.flags.delete(key)
    else this.flags.add(key)
    this.refresh()
  }
  refresh() {
    this.lines.visible = !!this.flags.size
    if (!this.lines.visible) return
    const positions: number[] = [],
      colors: number[] = []
    const p = this.game.pose
    if (this.flags.has('colliders')) {
      const debug = this.game.world.debugRender()
      for (let i = 0; i < debug.vertices.length; i += 6) {
        if (Math.abs(debug.vertices[i] - p.x) > 180 || Math.abs(debug.vertices[i + 2] - p.z) > 180)
          continue
        for (let j = 0; j < 6; j++) positions.push(debug.vertices[i + j])
        colors.push(1, 0.28, 0.09, 1, 0.28, 0.09)
      }
    }
    if (this.flags.has('lanes'))
      for (const e of this.game.net.near(p, 165))
        for (let i = 0; i < e.lanes; i++) {
          const a = along(e, 0, i),
            b = along(e, e.length, i)
          positions.push(a.x, 0.11, a.z, b.x, 0.11, b.z)
          colors.push(0, 0.3, 1, 0.3, 1, 0.62)
        }
    if (this.flags.has('chunks')) {
      const x = 200 * Math.floor(p.x / 200),
        z = 200 * Math.floor(p.z / 200)
      for (let a = -600; a <= 600; a += 200) {
        positions.push(x + a, 1, z - 600, x + a, 1, z + 600, x - 600, 1, z + a, x + 600, 1, z + a)
        for (let i = 0; i < 4; i++) colors.push(1, 0.85, 0)
      }
    }
    this.lines.geometry.dispose()
    this.lines.geometry = new T.BufferGeometry()
      .setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      .setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
}
