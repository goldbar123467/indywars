import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import { dist, type Point } from '../world/graph'
import { visibleMarkers } from './guide'

export { destinations, visiblePlaces } from './guide'

type Context = CanvasRenderingContext2D
type ScreenPoint = { x: number; y: number }
export type MapView = Point & { scale: number; selected?: string | null }
const ink = '#081729'
const paper = '#fff6dc'
const tau = 2 * Math.PI
const colors = {
  player: '#ff782b',
  route: '#39efd8',
  poi: paper,
  shop: '#d1aeff',
  patrol: '#ff6081',
  gold: '#ffcf40',
}
const accessible = {
  player: '#ffab32',
  route: '#65ddff',
  poi: '#ffffff',
  shop: '#83ffae',
  patrol: '#ef98f1',
  gold: '#ffed69',
}

export function mapPalette(settings: Settings) {
  return settings.colorblind ? accessible : colors
}

// The legend and radar share this silhouette. The larger map also has room
// for a shirt, coffee cup, record or grocery basket on the front of the bag.
export const shopPath = 'M3 8H7V6a5 5 0 0 1 10 0V8H21L22 22H2ZM9.5 8H14.5V6a2.5 2.5 0 0 0-5 0Z'
const stamps: Record<string, string> = {
  apparel: 'M5 13 9 10H10Q12 14 14 10H15L19 13 17 16 15 15V20H9V15L7 16Z',
  diner: 'M6 11H16a3 3 0 0 1 0 6H15Q14 19 12 19H9Q6 19 6 16ZM15 13V15H16a1 1 0 0 0 0-2Z',
  records: 'M7 15a5 5 0 1 0 10 0 5 5 0 1 0-10 0M10.5 15a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  market: 'M5 12H19L17 19H7ZM9 14V17H11V14ZM13 14V17H15V14Z',
  bank: 'M5 13 12 9 19 13ZM6 14H8V18H6ZM11 14H13V18H11ZM16 14H18V18H16ZM5 19H19V21H5Z',
  atm: 'M5 11H19V19H5ZM8 13H16V17H8ZM11 14H13V16H11Z',
}
let bag: Path2D | undefined
const stampPaths: Partial<Record<keyof typeof stamps, Path2D>> = {}

function drawShop(
  ctx: Context,
  p: ScreenPoint,
  color: string,
  kind: keyof typeof stamps,
  radar: boolean,
) {
  bag ??= new Path2D(shopPath)
  ctx.save()
  ctx.translate(p.x, p.y)
  if (radar) ctx.scale(0.7, 0.7)
  ctx.translate(-12, -12)
  ctx.strokeStyle = ink
  ctx.lineWidth = 4
  ctx.stroke(bag)
  ctx.fillStyle = color
  ctx.fill(bag, 'evenodd')
  if (!radar && stamps[kind]) {
    ctx.fillStyle = ink
    ctx.fill((stampPaths[kind] ??= new Path2D(stamps[kind])), 'evenodd')
  }
  ctx.restore()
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

function routePin({ x, y }: ScreenPoint, radar: boolean) {
  if (!radar) return { x, y, near: false }
  const radius = Math.hypot(x, y)
  // At the last few metres a full diamond would disappear under the player.
  // Keep the bearing visible on the rim of the player's arrow instead.
  if (radius < 0.5) return null
  const k = Math.max(23, Math.min(84, radius)) / radius
  return { x: x * k, y: y * k, near: radius < 23 }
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
  north?: ScreenPoint,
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
  const pin = destination && routePin(project(destination), radar)
  const reserved = ({ x, y }: ScreenPoint) =>
    (north && Math.hypot(x - north.x, y - north.y) < 20) ||
    (pin && Math.hypot(x - pin.x, y - pin.y) < (radar ? 20 : 2))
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

  const markers = visibleMarkers(view, game.shops, radar)
  // Radar prioritizes nearby pickups. On the map the clickable marker wins
  // until the player zooms in enough to distinguish both locations.
  const pickups =
    scale >= 0.16
      ? gold.filter((p, i) => !progress.gold.includes(i) && dist(p, pose) <= 145 && visible(p))
      : []
  for (const p of markers) {
    if (!visible(p)) continue
    if (radar && pickups.some((item) => dist(item, p) * scale < 19)) continue
    const screen = project(p)
    const { x, y } = screen
    if (view.selected === p.id) dot(ctx, x, y, 18, palette.route + '55')
    if (reserved(screen)) continue
    if (p.type === 'shop') {
      drawShop(ctx, screen, palette.shop, p.kind, radar)
      continue
    }
    const r = radar ? 4.5 : 6.5
    dot(ctx, x, y, r + 2, ink)
    dot(ctx, x, y, r, palette.poi)
    dot(ctx, x, y, r * 0.46, ink)
  }

  if (scale >= 0.16) {
    for (const p of pickups) {
      if (!radar && markers.some((m) => dist(p, m) * scale < 22)) continue
      const screen = project(p)
      if (!reserved(screen)) star(ctx, screen.x, screen.y, palette.gold)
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
  if (pin?.near) {
    ctx.save()
    ctx.translate(pin.x, pin.y)
    ctx.rotate(Math.atan2(pin.x, -pin.y))
    ctx.beginPath()
    ctx.moveTo(0, -5)
    ctx.lineTo(8, 4)
    ctx.lineTo(0, 1)
    ctx.lineTo(-8, 4)
    icon(ctx, palette.route, 4)
    ctx.restore()
  } else if (pin) {
    diamond(ctx, pin.x, pin.y, radar ? 8 : 11, palette.route)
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
