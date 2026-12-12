import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

mkdirSync('data/osm', { recursive: true })
const boxes = {
  core: '39.7493,-86.182,39.7859,-86.133',
  speedway: '39.781,-86.252,39.810,-86.222',
  ripple: '39.860,-86.154,39.879,-86.131',
  lake: '39.84,-86.322,39.89,-86.276',
}
for (const [key, bbox] of Object.entries(boxes)) {
  const path = 'data/osm/' + key + '.json.gz'
  if (existsSync(path) && !process.argv.includes('--refresh')) continue
  const query =
    '[out:json][timeout:90][bbox:' +
    bbox +
    '];' +
    '(way[highway][name];way[highway=motorway_link];way[building];way[waterway];' +
    'way[natural=water];node[highway=traffic_signals];node[highway=stop];' +
    'node[highway=bus_stop];);out body geom;'
  for (const server of ['overpass-api.de', 'overpass.kumi.systems']) {
    try {
      const response = await fetch(
        'https://' + server + '/api/interpreter?data=' + encodeURIComponent(query),
        {
          headers: { 'User-Agent': 'CircleCity/0.2 (offline urban game assets)' },
          signal: AbortSignal.timeout(115000),
        },
      )
      if (!response.ok) throw Error(response.status + ' ' + (await response.text()).slice(0, 160))
      const raw = await response.text()
      const data = JSON.parse(raw)
      if (data.remark || !data.elements.length) throw Error('Incomplete response')
      writeFileSync(path, gzipSync(raw))
      console.log(key, server, data.osm3s.timestamp_osm_base, data.elements.length)
      break
    } catch (error) {
      console.warn(key, server, String(error))
    }
  }
  if (!existsSync(path)) throw Error('No usable extract for ' + key)
}
