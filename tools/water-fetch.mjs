import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

mkdirSync('data/osm', { recursive: true })
const path = 'data/osm/water.json.gz'
const query =
  '[out:json][timeout:90][bbox:39.63,-86.34,39.93,-85.94];' +
  '(relation[natural=water][name~"Eagle Creek Reservoir|White River|Central Canal"];' +
  'way[natural=water][name~"Eagle Creek Reservoir|White River|Central Canal"];' +
  'way[waterway=river];way[waterway=canal];way[waterway=stream][name~"Eagle Creek|Fall Creek"];' +
  'way[highway][name~"Monon Trail|Central Canal Towpath"];);out body geom;'
if (!existsSync(path) || process.argv.includes('--refresh')) {
  for (const server of ['overpass-api.de', 'overpass.kumi.systems', 'overpass.private.coffee']) {
    try {
      const r = await fetch('https://' + server + '/api/interpreter?data=' + encodeURIComponent(query), {
        headers: { 'User-Agent': 'CircleCity/0.3 (offline game assets)' },
        signal: AbortSignal.timeout(105000),
      })
      if (!r.ok) throw Error(r.status + ' ' + (await r.text()).slice(0, 130))
      const raw = await r.text(),
        data = JSON.parse(raw)
      if (data.remark || !data.elements.length) throw Error(data.remark || 'Incomplete response')
      writeFileSync(path, gzipSync(raw))
      console.log(server, data.osm3s.timestamp_osm_base, data.elements.length)
      break
    } catch (error) {
      console.warn(server, String(error))
    }
  }
  if (!existsSync(path)) throw Error('No usable water data')
}
