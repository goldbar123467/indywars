import { MathUtils, PointLight } from 'three/webgpu'
import type { Game } from '../gameplay/game'
import type { View } from '../render/view'

type Fixture = readonly [
  x: number, y: number, z: number, color: number, range: number, day: number, night: number,
]

// Local positions in meters. Keep the warm chandelier distinct from the task lights.
const loft: Fixture[] = [
  [-4.2, 2.8, 4.65, 0xffbf83, 11, 3.4, 14],
  [-4.5, 2.7, -7, 0xffe6c7, 9, 2.6, 10],
  [6.4, 2.8, 5, 0xffb57a, 8, 2.2, 9],
  [3.4, 3, -8, 0xffd8ad, 10, 3, 12],
]

const garage: Fixture[] = [
  [-3.6, 4.4, -2.4, 0xe4f3ff, 12, 13, 25],
  [2.4, 4.4, 2.7, 0xffebd4, 12, 12, 23],
  [-7.5, 4, 2.6, 0xb7d7ff, 9, 4, 13],
  [5.6, 3.5, -7.6, 0xffc48e, 8, 7, 16],
]

export class HomeLighting {
  private readonly lights = loft.map(() => new PointLight(0xffffff, 0, 10, 2))
  private fixtures?: Fixture[]
  private dimmer = 0

  constructor(private readonly view: View, private readonly game: Game) {
    view.scene.add(...this.lights)
  }

  sync(dt: number, inside: boolean, inGarage: boolean) {
    // Reuse the same shadowless lights across the elevator cut. Changing the
    // scene's light count at the garage door would rebuild material pipelines.
    const fixtures = inside ? loft : garage
    if (fixtures !== this.fixtures) {
      this.fixtures = fixtures
      fixtures.forEach(([x, y, z, color, range], i) => {
        const light = this.lights[i]
        light.position.set(967 + x, (inside ? 72 : 0) + y, -828 + z)
        light.color.setHex(color)
        light.distance = range
      })
    }

    // Fade in while approaching from N Park so the bay is lit before entry.
    const { x, z } = this.game.pose
    const distance = Math.max(Math.abs(x - 967), Math.abs(z + 828))
    const gain = inside || inGarage ? 1 : 1 - MathUtils.smoothstep(distance, 24, 50)
    if (!gain) {
      for (const light of this.lights) light.intensity = 0
      return
    }

    // Match the sky's solar angle, preserving the player's photo exposure.
    const { hour, weather, filter, effects } = this.view.state
    const time = filter === 'Golden Hour Hoosier' ? 17.25 : hour
    const altitude = Math.sin(((time - 6) * Math.PI) / 12)
    const daylight = MathUtils.smoothstep(altitude, -0.14, 0.26)
    const overcast = weather === 'clear' ? 0 : weather === 'thunderstorm' ? 0.32 : 0.17
    const target = 1 - daylight * (1 - overcast)
    this.dimmer = MathUtils.damp(this.dimmer, target, 6, dt)
    const level = gain * (effects.shadows ? 1 : 1 - 0.42 * daylight)
    for (let i = 0; i < fixtures.length; i++) {
      const fixture = fixtures[i]
      this.lights[i].intensity = level * MathUtils.lerp(fixture[5], fixture[6], this.dimmer)
    }
  }
}
