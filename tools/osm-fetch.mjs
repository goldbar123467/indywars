import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const path = 'data/osm/mile-square.json.gz'
if (existsSync(path) && !process.argv.includes('--refresh')) {
  console.log('Using', path)
  process.exit(0)
}
mkdirSync('data/osm', { recursive: true })
const query =
  '[out:json][timeout:75][bbox:39.7592,-86.1705,39.7776,-86.1457];(way[highway];way[building];way[railway];way[waterway];way[leisure=park];way[amenity=parking];node[highway];node[natural=tree];);out body geom;'
for (const host of ['overpass-api.de', 'overpass.private.coffee', 'overpass.kumi.systems']) {
  try {
    const url = 'https://' + host + '/api/interpreter?data=' + encodeURIComponent(query)
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CircleCity/0.1 (local map prototype, Indianapolis)' },
      signal: AbortSignal.timeout(96000),
    })
    if (!res.ok) throw Error(res.status + ' ' + (await res.text()).slice(0, 200))
    const body = await res.text()
    const data = JSON.parse(body)
    if (data.remark || data.elements.length < 500) throw Error(data.remark || 'Incomplete map')
    writeFileSync(path, gzipSync(body))
    console.log(host, data.osm3s, data.elements.length)
    process.exit(0)
  } catch (err) {
    console.error(host, err)
  }
}
process.exitCode = 1
