import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { setTimeout as wait } from 'node:timers/promises'
const dir = 'data/osm/county/'
mkdirSync(dir, { recursive: true })
const mirrors = ['overpass-api.de', 'overpass.kumi.systems']
async function get(id, s, w, n, e, depth = 0) {
  const path = dir + id + '.json.gz'
  if (existsSync(path) && !process.argv.includes('--refresh')) return
  const bbox = [s, w, n, e].map((v) => v.toFixed(6)).join(',')
  const query =
    '[out:json][timeout:120][bbox:' +
    bbox +
    '];way[highway~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|living_street|unclassified)$"];out body geom;'
  for (const host of mirrors) {
    try {
      const r = await fetch('https://' + host + '/api/interpreter?data=' + encodeURIComponent(query), {
        headers: { 'User-Agent': 'CircleCity/0.3 (local offline urban game map)' },
        signal: AbortSignal.timeout(142000),
      })
      if (!r.ok) throw Error(r.status + ' ' + (await r.text()).slice(0, 120))
      const raw = await r.text(),
        data = JSON.parse(raw)
      if (data.remark || !data.elements.length) throw Error(data.remark || 'Incomplete')
      writeFileSync(path, gzipSync(raw))
      console.log(path, bbox, data.elements.length, data.osm3s.timestamp_osm_base)
      return
    } catch (error) {
      console.warn(host, id, error.message)
    }
  }
  if (depth >= 2) throw Error('No response ' + id)
  await wait(3000)
  const mid = (s + n) / 2
  await get(id + 'a', s, w, mid, e, depth + 1)
  await get(id + 'b', mid, w, n, e, depth + 1)
}
const missing = []
for (const [i, j] of [
  [1, 1],
  [2, 0],
  [2, 1],
  [1, 0],
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 2],
]) {
  try {
    await get(
      'roads-' + i + '-' + j,
      39.63 + 0.1 * i,
      -86.34 + (0.4 * j) / 3,
      39.63 + 0.1 * (i + 1),
      -86.34 + (0.4 * (j + 1)) / 3,
    )
  } catch (e) {
    missing.push(e.message)
  }
}
if (missing.length) throw Error(missing.join(', '))
