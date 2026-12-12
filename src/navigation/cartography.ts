import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import { at, names, type Place } from '../gameplay/locations'
import type { Road } from '../world/assets'
import type { Point } from '../world/graph'
import { atlas } from './basemap'
import { drawSymbols, mapPalette, visiblePlaces, type MapView } from './symbols'

export { mapBounds } from './basemap'
export { destinations, visiblePlaces, mapPalette, type MapView } from './symbols'

// Use the same anchors as fast travel and missions. The map has no separate
// projection or manually compressed district offsets.
const districtNames: Partial<Record<Place, string>> = {
  circle: 'Mile Square',
  ripple: 'Broad Ripple',
  speedway: 'Speedway',
  lake: 'Eagle Creek',
  steps: 'Fountain Square',
  mass: 'Mass Ave',
  canal: 'Central Canal',
  stadium: 'Stadium District',
  ramp: 'Inner Loop',
  monon: 'Monon Trail',
  belt: 'Outer Beltway',
}
type Box = { x: number; y: number; w: number; h: number }

function labels(
  ctx: CanvasRenderingContext2D,
  view: MapView,
  game: Game,
  settings: Settings,
  roads: Road[][],
  halfWidth: number,
  halfHeight: number,
) {
  const { scale, selected } = view
  const project = (p: Point) => ({ x: (p.x - view.x) * scale, y: (p.z - view.z) * scale })
  const occupied: Box[] = [{ ...project(game.pose), w: 20, h: 20 }]
  if (game.destination) occupied.push({ ...project(game.destination), w: 13, h: 13 })
  const places = visiblePlaces(view)
  for (const place of places) occupied.push({ ...project(at(place)), w: 9, h: 9 })
  const palette = mapPalette(settings)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#0b1b2af5'
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    rotation = 0,
    span = Infinity,
  ) {
    if (Math.abs(x) > halfWidth || Math.abs(y) > halfHeight) return false
    const length = ctx.measureText(text).width
    if (length > span) return false
    const cos = Math.abs(Math.cos(rotation)),
      sin = Math.abs(Math.sin(rotation))
    const w = (cos * length + sin * size) / 2 + 7
    const h = (sin * length + cos * size) / 2 + 4
    if (occupied.some((o) => Math.abs(o.x - x) < w + o.w && Math.abs(o.y - y) < h + o.h)) return false
    occupied.push({ x, y, w, h })
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rotation)
    ctx.lineWidth = size > 14 ? 5.5 : 4
    ctx.fillStyle = color
    ctx.strokeText(text, 0, 0)
    ctx.fillText(text, 0, 0)
    ctx.restore()
    return true
  }

  if (selected) {
    const { x, y } = project(at(selected))
    ctx.font = '600 16px Barlow, sans-serif'
    if (!label(names[selected], x, y - 32, 16, palette.route)) {
      label(names[selected], x, y + 34, 16, palette.route)
    }
  }
  if (scale < 1.5) {
    const size = scale < 0.13 ? 16 : 21
    ctx.font = 'italic 800 ' + size + 'px "Barlow Condensed", sans-serif'
    ctx.letterSpacing = '1.5px'
    for (const key of Object.keys(districtNames) as Place[]) {
      if (selected === key && names[key] === districtNames[key]) continue
      const { x, y } = project(at(key))
      const title = districtNames[key]!.toUpperCase()
      if (!label(title, x, y - 34, size, '#ffdda2')) label(title, x, y + 34, size, '#ffdda2')
    }
    ctx.letterSpacing = '0px'
  }
  if (scale < 0.13) return
  ctx.font = '600 14px Barlow, sans-serif'
  for (const place of places) {
    if (place === selected || (scale < 1.5 && districtNames[place] === names[place])) continue
    const { x, y } = project(at(place))
    if (!label(names[place], x, y + 21, 14, palette.poi)) label(names[place], x, y - 21, 14, palette.poi)
  }
  if (scale < 0.24) return
  // Place street labels along actual visible segments, longest classes first.
  // Try at most one successful label per street name on each viewport.
  const seen = new Set<string>()
  const maxLabels = Math.min(48, Math.ceil((halfWidth * halfHeight) / 15000))
  ctx.font = '600 12px Barlow, sans-serif'
  for (let k = roads.length - 1; k >= 1; k--) {
    for (const road of roads[k]) {
      if (!road.name || seen.has(road.name) || road.class.endsWith('_link')) continue
      const pts = road.points
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i]
        const dx = b[0] - a[0],
          dz = b[1] - a[1]
        const span = Math.hypot(dx, dz) * scale
        if (span < 65) continue
        const x = ((a[0] + b[0]) * 0.5 - view.x) * scale
        const y = ((a[1] + b[1]) * 0.5 - view.z) * scale
        if (Math.abs(x) > halfWidth || Math.abs(y) > halfHeight) continue
        const title = road.name.replace(/^(North|South|East|West) /, (s) => s[0] + '. ')
        const rotation = dx < 0 ? Math.atan2(-dz, -dx) : Math.atan2(dz, dx)
        if (label(title, x, y, 12, '#dfebef', rotation, span)) {
          seen.add(road.name)
          break
        }
      }
      if (seen.size >= maxLabels) return
    }
  }
}

export function drawMap(canvas: HTMLCanvasElement, game: Game, settings: Settings, view: MapView) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  // Keep the full-screen UI within an 8-megapixel backing surface on HiDPI.
  const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8_388_608 / (w * h)))
  const width = Math.round(w * ratio),
    height = Math.round(h * ratio)
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.setTransform(width / w, 0, 0, height / h, 0, 0)
  const roads = atlas(game.map).draw(ctx, view, view.scale, w, h)
  ctx.translate(w / 2, h / 2)
  labels(ctx, view, game, settings, roads, w / 2, h / 2)
  drawSymbols(ctx, game, settings, view, false)
  ctx.restore()
}
