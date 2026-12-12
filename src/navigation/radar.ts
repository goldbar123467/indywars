import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import type { MapData } from '../world/assets'
import type { Point } from '../world/graph'
import { atlas } from './basemap'
import { drawSymbols, mapPalette } from './symbols'

// A 200-unit logical dial rendered at twice the HUD resolution. Keep a
// north-up apron of streets so normal motion only needs a rotated blit.
const side = 340
type Patch = Point & { scale: number; image: HTMLCanvasElement }
const patches = new WeakMap<MapData, Patch>()

function streets(map: MapData, p: Point, scale: number) {
  let patch = patches.get(map)
  if (!patch) {
    const image = document.createElement('canvas')
    image.width = image.height = side * 2
    patch = { x: 0, z: 0, scale: 0, image }
    patches.set(map, patch)
  }
  const offset = Math.max(Math.abs(p.x - patch.x), Math.abs(p.z - patch.z))
  if (scale !== patch.scale || offset * scale > side / 2 - 102) {
    patch.x = p.x
    patch.z = p.z
    patch.scale = scale
    const g = patch.image.getContext('2d')!
    g.setTransform(2, 0, 0, 2, 0, 0)
    atlas(map).draw(g, patch, scale, side, side)
  }
  return patch
}

export function drawRadar(canvas: HTMLCanvasElement, game: Game, settings: Settings) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { pose, map, destination } = game
  const scale = game.driving ? 0.55 : 0.95
  const patch = streets(map, pose, scale)
  const { yaw } = pose
  ctx.save()
  ctx.setTransform(canvas.width / 200, 0, 0, canvas.height / 200, canvas.width / 2, canvas.height / 2)
  ctx.beginPath()
  ctx.arc(0, 0, 100, 0, 2 * Math.PI)
  ctx.clip()
  ctx.save()
  ctx.rotate(yaw)
  ctx.drawImage(
    patch.image,
    (patch.x - pose.x) * scale - side / 2,
    (patch.z - pose.z) * scale - side / 2,
    side,
    side,
  )
  ctx.lineWidth = 1.35
  ctx.strokeStyle = '#fff6dcaf'
  ctx.beginPath()
  for (let i = 0; i < 24; i++) {
    ctx.moveTo(0, -100)
    ctx.lineTo(0, i % 6 === 0 ? -93 : -97)
    ctx.rotate(Math.PI / 12)
  }
  ctx.stroke()
  ctx.restore()

  // Reserve the compass marker's footprint before drawing nearby shops.
  // Move the N inward when a distant GPS pin occupies the same bearing.
  const northward = destination ? (pose.z - destination.z) * scale : 0
  const nearPin =
    destination && northward > 65 && Math.abs(destination.x - pose.x) * scale < northward * 0.26
  const r = nearPin ? Math.min(62, northward - 22) : 86
  const x = Math.sin(yaw) * r,
    y = -Math.cos(yaw) * r
  drawSymbols(ctx, game, settings, { x: pose.x, z: pose.z, scale }, true, { x, y })
  ctx.fillStyle = '#081729'
  ctx.beginPath()
  ctx.arc(x, y, 10, 0, 2 * Math.PI)
  ctx.fill()
  ctx.font = 'italic 800 15px "Barlow Condensed", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = mapPalette(settings).poi
  ctx.fillText('N', x, y + 0.5)
  ctx.restore()
}
