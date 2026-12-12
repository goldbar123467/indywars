import type { MapData } from '../world/assets'
import type { Pose } from '../gameplay/drive'

export function cartography(map: MapData) {
  const base = document.createElement('canvas')
  base.width = base.height = 3072
  const g = base.getContext('2d')!
  g.translate(1536, 1536)
  g.scale(1.25, 1.25)
  g.fillStyle = '#152335'
  g.fillRect(-1250, -1250, 2500, 2500)
  g.fillStyle = '#334558'
  for (const { points } of map.buildings) {
    g.beginPath()
    for (const p of points) g.lineTo(...p)
    g.fill()
  }
  g.lineJoin = g.lineCap = 'round'
  for (const { points, width } of map.roads) {
    g.strokeStyle = width < 9 ? '#6c7e8d' : '#ebe6cf'
    g.lineWidth = width * 0.78
    g.beginPath()
    for (const p of points) g.lineTo(...p)
    g.stroke()
  }
  g.fillStyle = '#527f70'
  g.beginPath()
  g.arc(0, 0, 47, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#d0cebe'
  g.fillRect(-14, -14, 28, 28)
  return (canvas: HTMLCanvasElement, p: Pose) => {
    const ctx = canvas.getContext('2d')!
    const a = p.yaw
    ctx.save()
    ctx.translate(180, 180)
    ctx.fillStyle = '#152335'
    ctx.fillRect(-180, -180, 360, 360)
    ctx.rotate(a)
    ctx.drawImage(base, -1536 - p.x * 1.25, -1536 - p.z * 1.25)
    ctx.restore()
    const x = 180 + Math.sin(a) * 149,
      y = 180 - Math.cos(a) * 149
    ctx.fillStyle = '#0b1422'
    ctx.beginPath()
    ctx.arc(x, y, 19, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 24px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('N', x, y + 8)
    ctx.beginPath()
    ctx.moveTo(180, 151)
    ctx.lineTo(201, 204)
    ctx.lineTo(180, 193)
    ctx.lineTo(159, 204)
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#121d2d'
    ctx.lineWidth = 11
    ctx.stroke()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.fillStyle = '#ff5e18'
    ctx.fill()
  }
}
export function nearest(map: MapData, { x, z }: Pose) {
  let best = Infinity,
    label = 'Mile Square'
  for (const { name, points } of map.roads) {
    if (!name) continue
    for (let i = 1; i < points.length; i++) {
      const [u, v] = points[i - 1],
        dx = points[i][0] - u,
        dz = points[i][1] - v
      const t = Math.min(1, Math.max(0, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz)))
      const d = (x - u - t * dx) ** 2 + (z - v - t * dz) ** 2
      if (d < best) {
        best = d
        label = name
      }
    }
  }
  return label.replace(/^(North|South|East|West) /, (s) => s.charAt(0) + '. ')
}
