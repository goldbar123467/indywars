import type { Game } from '../gameplay/game'
import { wrap } from '../gameplay/drive'
import tuning from '../gameplay/vehicles.json'
import type { View } from '../render/view'
import { dist, type Point } from '../world/graph'
import { loadResidenceAsset, type Action, type ResidenceAsset } from './assets'
import { HomeCamera } from './camera'
import { HomeLighting } from './lighting'
import { Stereo } from './stereo'

const roof = 72
const lift = { x: 7, z: -8, type: 'elevator', label: 'Lift' }
const bay = { x: -1, z: 0, type: 'garage', label: 'Manage garage' }
const worldPose = (x: number, z: number, yaw = Math.PI / 2) => ({ x: 967 + x, z: -828 + z, yaw })
const jackets = [
  ['#203551', 'Midnight blue'],
  ['#f5e9d1', 'Limestone'],
  ['#1f776b', 'Canal green'],
  ['#912942', 'Black cherry'],
  ['', 'Racing orange'],
]

export class Home {
  readonly ready: Promise<void>
  private loft: ResidenceAsset | null = null
  private tower: ResidenceAsset | null = null
  private readonly lighting: HomeLighting
  private readonly rig: HomeCamera
  private readonly stereo = new Stereo()
  private panorama = false
  private liftTimer = 0

  constructor(private readonly view: View, private readonly game: Game) {
    this.lighting = new HomeLighting(view, game)
    this.rig = new HomeCamera(view, game)
    this.ready = this.load()
  }

  private async load() {
    const [tower, loft] = await Promise.all([
      loadResidenceAsset(this.view, this.game, 'tower'),
      loadResidenceAsset(this.view, this.game, 'loft'),
    ])
    this.tower = tower
    this.loft = loft
    if (loft && !tower) loft.root.visible = false
  }

  begin(): void {
    const game = this.game
    this.panorama = false
    this.liftTimer = 0
    this.stereo.stop()
    if (!this.tower) return
    game.reset(worldPose(bay.x, bay.z))
    const [x, z, yaw] = this.loft?.spawn ?? [lift.x, lift.z, Math.PI / 2]
    game.walk(worldPose(x, z, yaw), this.loft ? roof + 0.08 : 0)
    game.message(this.loft ? '317 Mass Ave   ·   Penthouse' : '317 Mass Ave   ·   Private garage')
  }

  private withinTower({ x, z }: Point) {
    return Math.abs(x - 967) <= 10.8 && Math.abs(z + 828) <= 14.5
  }

  get inside(): boolean {
    return !!this.loft && !this.game.driving && this.game.walker.y >= roof - 1 && this.withinTower(this.game.pose)
  }

  get garage(): boolean {
    return !!this.tower && (this.game.driving || this.game.walker.y < 6) && this.withinTower(this.game.pose)
  }

  private distance(action: Action) {
    const { x, z } = this.game.pose
    return Math.hypot(x - 967 - action.x, z + 828 - action.z)
  }

  private nearby(): Action | undefined {
    const game = this.game
    if (game.transition || game.banner || game.wreck) return
    const upstairs = this.inside
    if (!upstairs && !this.garage) return
    if (game.driving) return Math.abs(game.car.speed) < 1.25 ? bay : undefined
    const actions = (upstairs ? this.loft : this.tower)?.actions ?? []
    let nearest: Action | undefined
    let best = Infinity
    for (const action of actions) {
      if (action.type === 'elevator' && !this.loft) continue
      const d = this.distance(action)
      if (d < best && d <= (action.type === 'elevator' ? 2.3 : 1.95)) {
        best = d
        nearest = action
      }
    }
    if (!nearest && this.loft && this.distance(lift) < 2.3) return lift
    if (!nearest && !upstairs && dist(game.pose, game.car.pose) < 4.2) return bay
    return nearest
  }

  private guide(name: string, target: Point) {
    const { pose, input } = this.game
    const relative = wrap(Math.atan2(pose.x - target.x, pose.z - target.z) - input.orbit)
    const direction = Math.abs(relative) > 2.45 ? 'behind' : Math.abs(relative) < 0.46
      ? 'ahead' : relative > 0 ? 'left' : 'right'
    return name + ' ' + direction + '   ·   ' + Math.ceil(dist(pose, target)) + ' m'
  }

  private liftGuide() {
    return this.guide('Lift', worldPose(lift.x, lift.z))
  }

  get prompt(): string {
    const g = this.game
    if (g.transition || g.banner || (!this.inside && !this.garage)) return ''
    const action = this.nearby()
    if (action) {
      switch (action.type) {
        case 'elevator':
          return this.inside ? 'E   Lift to garage' : 'E   Lift to penthouse'
        case 'garage':
          if (g.driving) return 'E   Manage garage     ·     F   Get out'
          if (dist(g.pose, g.car.pose) < 4.2) {
            return 'F   Enter ' + tuning[g.car.model].name + '     ·     E   Manage garage'
          }
          return 'E   Manage garage'
        case 'bed':
          return 'E   Rest for 8 hours'
        case 'wardrobe':
          return 'E   Change jacket'
        case 'stereo':
          return this.stereo.playing ? 'E   Stop record' : 'E   Play record'
        case 'view':
          return this.panorama ? 'E   Leave skyline view' : 'E   Look over downtown'
      }
    }
    if (g.driving) return ''
    if (this.garage && this.withinTower(g.car.pose)) {
      return this.guide('Car', g.car.pose) + (this.loft ? '     /     ' + this.liftGuide() : '')
    }
    return this.loft ? this.liftGuide() : ''
  }

  interact(): boolean {
    const g = this.game
    const action = this.nearby()
    if (!action) {
      if (!this.inside) return false
      g.message(this.liftGuide())
      return true
    }
    switch (action.type) {
      case 'elevator': {
        if (this.liftTimer > 0) return true
        const up = !this.inside
        const [x, z, yaw] = this.tower?.spawn ?? [lift.x, lift.z, Math.PI / 2]
        g.walk(worldPose(x, z, yaw), up ? roof + 0.08 : 0)
        this.liftTimer = 0.55
        g.events.emit('sound', 'collect')
        const parked = this.withinTower(g.car.pose)
        g.message(up ? '317 Mass Ave   ·   Penthouse' : parked
          ? this.guide('Car', g.car.pose) + '     /     F   Enter'
          : 'Private garage   ·   Walk out to N Park Ave')
        break
      }
      case 'garage':
        g.events.emit('garage', true)
        break
      case 'bed': {
        if (g.mission || g.heat.level) {
          g.message('Finish your job or lose the patrols before resting')
          break
        }
        const state = this.view.state
        state.hour = (state.hour + 8) % 24
        g.universe.calendar.tick(0, state.hour)
        g.progress.health = g.walker.stamina = 100
        g.events.emit('sound', 'reward')
        g.events.emit('autosave', true)
        g.message('Eight hours later   ·   Health and stamina restored')
        break
      }
      case 'wardrobe': {
        const index = jackets.findIndex(([color]) => color === g.progress.shirt)
        const [color, name] = jackets[(index + 1) % jackets.length]
        g.progress.shirt = color
        g.events.emit('sound', 'click')
        g.events.emit('autosave', true)
        g.message(name + ' jacket')
        break
      }
      case 'stereo':
        this.stereo.playing = !this.stereo.playing
        g.events.emit('sound', 'click')
        g.message(this.stereo.playing ? 'Now playing   ·   Walnut After Dark' : 'Stereo off')
        break
      case 'view':
        this.panorama = !this.panorama
        if (this.panorama) {
          g.input.orbit = Math.atan2(g.pose.x, g.pose.z)
          g.input.pitch = -0.08
        }
        break
      default:
        return false
    }
    return true
  }

  tick(dt: number): void {
    this.liftTimer = Math.max(0, this.liftTimer - dt)
    if (this.panorama && (!this.inside || this.game.walker.speed > 0.2 || this.game.aiming)) {
      this.panorama = false
    }
  }

  sync(dt: number, radioVolume = 0.34): void {
    const inside = this.inside
    this.lighting.sync(dt, inside, this.garage)
    if (!inside) this.stereo.stop()
    else if (dt > 0) this.stereo.sync(this.view.camera, radioVolume)
  }

  camera(): void {
    const { camera, state } = this.view
    if (state.photo || state.title) return
    if (!this.panorama || !this.inside) {
      this.rig.update(this.inside, this.garage)
      return
    }
    const { pose, input, walker } = this.game
    camera.position.set(pose.x - 0.45 * Math.sin(input.orbit), walker.y + 1.68, pose.z - 0.45 * Math.cos(input.orbit))
    camera.rotation.set(input.pitch, input.orbit, 0, 'YXZ')
  }
}
