import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import { at, places, type Place } from '../gameplay/locations'
import { dist, type Point } from '../world/graph'

type Context = CanvasRenderingContext2D
export type MapView = Point & { scale: number; selected?: Place | null }
const ink = '#081729'
const paper = '#fff6dc'
const tau = 2 * Math.PI
const colors = { player: '#ff782b', route: '#39efd8', poi: paper, patrol: '#ff6081', gold: '#ffcf40' }
const accessible = {
  player: '#ffab32',
  route: '#65ddff',
  poi: '#ffffff',
  patrol: '#ef98f1',
  gold: '#ffed69',
}

export function mapPalette(settings: Settings) {
  return settings.colorblind ? accessible : colors
}

// Priority order is shared with the hit test so hidden destinations never
// intercept clicks intended for a different point on the map.
export const destinations: Place[] = [
  'circle',
  'garage',
  'shop',
  'steps',
  'mass',
  'canal',
  'stadium',
  'speedway',
  'ripple',
  'lake',
  'hospital',
  'police',
  'rail',
  'state',
  'hoops',
  'tower',
  'library',
  'monon',
  'pit',
]

export function visiblePlaces(view: MapView) {
  const out: Place[] = view.selected ? [view.selected] : []
  const spacing2 = (27 / view.scale) ** 2
  for (const place of destinations) {
    const [x, z] = places[place]
    if (out.every((other) => (places[other][0] - x) ** 2 + (places[other][1] - z) ** 2 >= spacing2))
      out.push(place)
  }
  return out
}

function dot(ctx: Context, x: number, y: number, radius: number, fill: string) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, tau)
  ctx.fillStyle = fill
  ctx.fill()
}

function icon(ctx: Context, color: string, stroke = 3) {
  ctx.closePath()
  ctx.strokeStyle = ink
  ctx.lineWidth = stroke
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fill()
}

function diamond(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.lineTo(x + r, y)
  ctx.lineTo(x, y + r)
  ctx.lineTo(x - r, y)
  icon(ctx, color, 4)
  dot(ctx, x, y, 2.5, ink)
}

function star(ctx: Context, x: number, y: number, color: string) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const r = i % 2 ? 3.8 : 8.5
    ctx.lineTo(x + r * Math.sin(a), y - r * Math.cos(a))
  }
  icon(ctx, color)
}

// The origin is the viewport center. World north is -Z. On the radar,
// rotating by +yaw cancels the player's -yaw arrow rotation.
export function drawSymbols(
  ctx: Context,
  game: Game,
  settings: Settings,
  view: MapView,
  radar: boolean,
) {
  const { heat, pop, gold, progress, pose, destination, waypoint, path } = game
  const { scale } = view
  const palette = mapPalette(settings)
  const yaw = radar ? pose.yaw : 0
  const cos = Math.cos(yaw) * scale,
    sin = Math.sin(yaw) * scale
  const project = (p: Point) => ({
    x: (p.x - view.x) * cos - (p.z - view.z) * sin,
    y: (p.x - view.x) * sin + (p.z - view.z) * cos,
  })
  const visible = (p: Point) => !radar || dist(p, view) * scale < 91
  ctx.save()
  ctx.lineJoin = ctx.lineCap = 'round'

  if (heat.searching) {
    const center = project(heat.last)
    ctx.save()
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = palette.patrol
    ctx.lineWidth = 2
    dot(ctx, center.x, center.y, Math.max(6, heat.radius * scale), palette.patrol + '3d')
    ctx.stroke()
    ctx.restore()
  }

  if (destination && path.length > 1 && dist(path[path.length - 1], destination) < 2) {
    ctx.beginPath()
    const reach = 110 / scale
    let tracing = false
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      if (
        radar &&
        (Math.min(a.x, b.x) > view.x + reach ||
          Math.max(a.x, b.x) < view.x - reach ||
          Math.min(a.z, b.z) > view.z + reach ||
          Math.max(a.z, b.z) < view.z - reach)
      ) {
        tracing = false
        continue
      }
      if (!tracing) {
        const start = project(a)
        ctx.moveTo(start.x, start.y)
      }
      const end = project(b)
      ctx.lineTo(end.x, end.y)
      tracing = true
    }
    ctx.lineWidth = radar ? 7 : 8
    ctx.strokeStyle = ink
    ctx.stroke()
    ctx.lineWidth = radar ? 4 : 5
    ctx.strokeStyle = palette.route
    ctx.stroke()
  }

  for (const key of visiblePlaces(view)) {
    const p = at(key)
    if (!visible(p)) continue
    const { x, y } = project(p)
    const selected = view.selected === key
    if (selected) dot(ctx, x, y, 18, palette.route + '55')
    const r = radar ? 4.5 : 6.5
    dot(ctx, x, y, r + 2, ink)
    dot(ctx, x, y, r, palette.poi)
    dot(ctx, x, y, r * 0.46, ink)
  }

  if (scale >= 0.16) {
    for (let i = 0; i < gold.length; i++) {
      const p = gold[i]
      if (progress.gold.includes(i) || dist(p, pose) > 145 || !visible(p)) continue
      const { x, y } = project(p)
      star(ctx, x, y, palette.gold)
    }
    for (let i = 0; i < game.ramps.length; i++) {
      const p = game.ramps[i]
      if (progress.jumps.includes(i) || dist(p, pose) > 145 || !visible(p)) continue
      const { x, y } = project(p)
      ctx.beginPath()
      ctx.moveTo(x - 7, y + 4)
      ctx.lineTo(x + 6, y - 5)
      ctx.lineTo(x + 6, y + 4)
      icon(ctx, palette.gold)
    }
    if (!game.driving && visible(game.car.pose) && dist(game.car.pose, pose) * scale > 12) {
      const { x, y } = project(game.car.pose)
      ctx.beginPath()
      ctx.roundRect(x - 7, y - 5, 14, 10, 2)
      icon(ctx, palette.player)
      ctx.fillStyle = ink
      ctx.fillRect(x - 4, y - 2.5, 8, 4)
    }
  }

  for (const car of pop.cars) {
    if (!car.police || !visible(car.p)) continue
    const { x, y } = project(car.p)
    ctx.beginPath()
    ctx.moveTo(x, y - 7)
    ctx.lineTo(x + 6, y - 5)
    ctx.quadraticCurveTo(x + 7, y + 4, x, y + 7)
    ctx.quadraticCurveTo(x - 7, y + 4, x - 6, y - 5)
    icon(ctx, palette.patrol)
  }
  if (pop.blocked && visible(pop.blocked)) {
    const { x, y } = project(pop.blocked)
    ctx.beginPath()
    ctx.rect(x - 8, y - 3, 16, 6)
    icon(ctx, palette.patrol)
    ctx.fillStyle = ink
    ctx.fillRect(x - 4, y - 3, 2, 6)
    ctx.fillRect(x + 2, y - 3, 2, 6)
  }
  if (pop.heli && visible(pop.heli)) {
    const { x, y } = project(pop.heli)
    dot(ctx, x, y, 8, ink)
    dot(ctx, x, y, 6, palette.patrol)
    ctx.fillStyle = ink
    ctx.font = '800 10px Barlow, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('H', x, y)
  }
  if (!radar && waypoint && (!destination || dist(waypoint, destination) > 1)) {
    const p = project(waypoint)
    diamond(ctx, p.x, p.y, 8, palette.poi)
  }
  if (destination) {
    const { x, y } = project(destination)
    const k = radar ? 84 / Math.max(84, Math.hypot(x, y)) : 1
    diamond(ctx, k * x, k * y, radar ? 8 : 11, palette.route)
  }

  const player = project(pose)
  ctx.translate(player.x, player.y)
  ctx.rotate(yaw - pose.yaw)
  if (radar) ctx.scale(0.85, 0.85)
  ctx.beginPath()
  ctx.moveTo(0, -15)
  ctx.lineTo(11, 12)
  ctx.lineTo(0, 7)
  ctx.lineTo(-11, 12)
  icon(ctx, palette.player, 6)
  ctx.strokeStyle = paper
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.restore()
}
