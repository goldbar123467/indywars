import type { MapData, Road } from '../world/assets'
import type { Point, XY } from '../world/graph'

type Box = { left: number; top: number; right: number; bottom: number }
type Context = CanvasRenderingContext2D
type Feature = { points: XY[] }
// worldgen also includes these optional layers in the projected ODbL extract.
type Terrain = MapData & {
  parks?: XY[][]
  trails?: Feature[]
  islands?: XY[][]
}

const cell = (value: number) => Math.floor(value / 400)
const key = (x: number, z: number) => x * 65536 + z

// Index original geometry by reference. A long way can cross several cells,
// so queries deduplicate it before stroking without introducing tile seams.
class Grid<T extends Feature> {
  readonly bounds: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  private readonly cells = new Map<number, T[]>()
  constructor(features: T[]) {
    const bounds = this.bounds
    for (const feature of features) {
      let w = Infinity,
        n = Infinity,
        e = -Infinity,
        s = -Infinity
      for (const p of feature.points) {
        w = Math.min(w, p[0])
        n = Math.min(n, p[1])
        e = Math.max(e, p[0])
        s = Math.max(s, p[1])
      }
      bounds.left = Math.min(w, bounds.left)
      bounds.top = Math.min(n, bounds.top)
      bounds.right = Math.max(e, bounds.right)
      bounds.bottom = Math.max(s, bounds.bottom)
      for (let i = cell(w); i <= cell(e); i++) {
        for (let j = cell(n); j <= cell(s); j++) {
          const k = key(i, j)
          const list = this.cells.get(k)
          if (list) list.push(feature)
          else this.cells.set(k, [feature])
        }
      }
    }
  }

  query(rect: Box) {
    const result = new Set<T>()
    const x0 = cell(Math.max(rect.left, this.bounds.left))
    const z0 = cell(Math.max(rect.top, this.bounds.top))
    const x1 = cell(Math.min(rect.right, this.bounds.right))
    const z1 = cell(Math.min(rect.bottom, this.bounds.bottom))
    for (let i = x0; i <= x1; i++) {
      for (let j = z0; j <= z1; j++) {
        const list = this.cells.get(key(i, j))
        if (list) for (const item of list) result.add(item)
      }
    }
    return result
  }
}

function trace(ctx: Context, line: XY[]) {
  if (line.length < 2) return
  ctx.moveTo(line[0][0], line[0][1])
  for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1])
}

const baseColor = '#13273a'
const park = '#245049'
const water = '#17577c'
const styles = [
  { color: '#495e70', min: 0.6, width: 5 },
  { color: '#62798b', min: 0.85, width: 8 },
  { color: '#8799a5', min: 1.25, width: 10 },
  { color: '#aab5b6', min: 1.6, width: 12 },
  { color: '#e2deca', min: 2, width: 14 },
  { color: '#b8a489', min: 1.2, width: 7 },
  { color: '#efbc76', min: 2.6, width: 15 },
  { color: '#f5eacc', min: 2.6, width: 20 },
]
const rank: Record<string, number> = {
  service: 0,
  busway: 0,
  tertiary: 2,
  secondary: 3,
  primary: 4,
  motorway_link: 5,
  trunk_link: 5,
  motorway: 6,
  trunk: 6,
  raceway: 7,
}

function directionArrows(ctx: Context, groups: Road[][], scale: number) {
  ctx.beginPath()
  for (const group of groups) {
    for (const { oneway, points, width } of group) {
      if (width < 7 || !['yes', '1', 'true', '-1'].includes(oneway)) continue
      for (let i = 1; i < points.length; i++) {
        const [x, z] = points[i - 1]
        const dx = points[i][0] - x,
          dz = points[i][1] - z
        const length = Math.hypot(dx, dz)
        if (length * scale < 46) continue
        const k = ((oneway === '-1' ? -1 : 1) * 3) / (length * scale)
        const u = dx * k,
          v = dz * k
        // Keep the midpoint free for street names.
        const a = x + dx * 0.26,
          b = z + dz * 0.26
        ctx.moveTo(a - u + v, b - v - u)
        ctx.lineTo(a + u, b + v)
        ctx.lineTo(a - u - v, b - v + u)
      }
    }
  }
  ctx.strokeStyle = '#0c2035b8'
  ctx.lineWidth = 1.8 / scale
  ctx.stroke()
}

function roads(ctx: Context, lines: Iterable<Road>, scale: number) {
  const groups = styles.map((): Road[] => [])
  for (const line of lines) {
    const level = line.class === 'raceway' && line.width < 10 ? 2 : (rank[line.class] ?? 1)
    groups[level].push(line)
  }
  // Batch by hierarchy. Stroke in bounded groups to avoid a single giant
  // canvas path at county scale. Road widths stay legible when zooming out.
  for (let level = 0; level < groups.length; level++) {
    const { min, width, color } = styles[level]
    const group = groups[level]
    const size = Math.max(min / scale, width * 0.82)
    for (let i = 0; i < group.length; i += 384) {
      ctx.beginPath()
      const end = Math.min(group.length, i + 384)
      for (let k = i; k < end; k++) trace(ctx, group[k].points)
      if (level >= 5 || (level >= 2 && scale >= 0.3)) {
        ctx.lineWidth = size + 2 / scale
        ctx.strokeStyle = '#102336'
        ctx.stroke()
      }
      ctx.lineWidth = size
      ctx.strokeStyle = color
      ctx.stroke()
    }
  }
  if (scale >= 1.1) directionArrows(ctx, groups, scale)
  return groups
}

class Atlas {
  readonly streets: Grid<Road>
  private readonly buildings: Grid<Feature>
  private readonly streams: Grid<MapData['water'][number]>
  private readonly trails: Grid<Feature>
  private overview?: HTMLCanvasElement

  constructor(private map: Terrain) {
    this.streets = new Grid(map.roads)
    this.buildings = new Grid(map.buildings)
    this.streams = new Grid(map.water ?? [])
    this.trails = new Grid(map.trails ?? [])
  }

  private drawTerrain(ctx: Context, rect: Box, scale: number) {
    const { parks, shoreline, islands } = this.map
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.fillStyle = baseColor
    ctx.fillRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top)
    ctx.fillStyle = park
    for (const ring of parks ?? []) {
      ctx.beginPath()
      trace(ctx, ring)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(0, 0, 47, 0, 2 * Math.PI)
    ctx.fill()
    ctx.fillStyle = '#dbc9a4'
    ctx.fillRect(-11, -11, 22, 22)
    if (shoreline?.length) {
      ctx.fillStyle = water
      ctx.beginPath()
      trace(ctx, shoreline)
      ctx.fill()
      ctx.fillStyle = park
      for (const ring of islands ?? []) {
        ctx.beginPath()
        trace(ctx, ring)
        ctx.fill()
      }
    }
    ctx.strokeStyle = water
    for (const river of this.streams.query(rect)) {
      ctx.lineWidth = Math.max(river.width, 1.4 / scale)
      ctx.beginPath()
      trace(ctx, river.points)
      ctx.stroke()
    }
    if (scale < 0.19) return
    ctx.fillStyle = '#30485b'
    ctx.beginPath()
    for (const building of this.buildings.query(rect)) {
      trace(ctx, building.points)
      ctx.closePath()
    }
    ctx.fill()
    ctx.strokeStyle = '#5eae94'
    ctx.lineWidth = Math.max(2, 1.2 / scale)
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    for (const trail of this.trails.query(rect)) trace(ctx, trail.points)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // A single lazy 2400px overview caps county-scale memory at ~23 MB.
  // Only the interactive map can request it. The radar uses local vectors.
  private drawOverview(ctx: Context) {
    const { left, top, right, bottom } = this.streets.bounds
    const w = right - left,
      h = bottom - top
    if (!this.overview) {
      const scale = 2400 / Math.max(w, h)
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(w * scale)
      canvas.height = Math.ceil(h * scale)
      const g = canvas.getContext('2d')!
      g.scale(scale, scale)
      g.translate(-left, -top)
      this.drawTerrain(g, this.streets.bounds, scale)
      roads(g, this.map.roads, scale)
      this.overview = canvas
    }
    ctx.drawImage(this.overview, left, top, w, h)
  }

  draw(ctx: Context, center: Point, scale: number, width: number, height: number) {
    const dx = width / (2 * scale) + 65,
      dz = height / (2 * scale) + 65
    const rect = { left: center.x - dx, top: center.z - dz, right: center.x + dx, bottom: center.z + dz }
    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.scale(scale, scale)
    ctx.translate(-center.x, -center.z)
    const { left, top, right, bottom } = this.streets.bounds
    ctx.fillStyle = '#0b1d2e'
    ctx.fillRect(rect.left, rect.top, dx * 2, dz * 2)
    ctx.beginPath()
    ctx.rect(left, top, right - left, bottom - top)
    ctx.clip()
    let groups: Road[][] = []
    if (scale < 0.1) this.drawOverview(ctx)
    else {
      this.drawTerrain(ctx, rect, scale)
      groups = roads(ctx, this.streets.query(rect), scale)
    }
    ctx.restore()
    return groups
  }
}

const atlases = new WeakMap<MapData, Atlas>()
export function atlas(map: MapData) {
  let value = atlases.get(map)
  if (!value) {
    value = new Atlas(map)
    atlases.set(map, value)
  }
  return value
}

export function mapBounds(map: MapData) {
  return atlas(map).streets.bounds
}
