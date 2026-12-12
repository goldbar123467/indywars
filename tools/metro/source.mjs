import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { gunzipSync, gzipSync } from 'node:zlib'

const directory = 'data/osm/metro'
const source = directory + '/source.json'
const pbf = 'data/osm/indiana.osm.pbf'
const region = 'tools/metro/region.json'
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const indiana = {
  url: 'https://download.geofabrik.de/north-america/us/indiana/indiana-261211.osm.pbf',
  sha256: '19579db63b53fba0fa3d8f172ae44a91b206ca9bc254d414a51a8d5619bc3364',
}
export const credits = {
  attribution:
    '© OpenStreetMap contributors (ODbL) · Microsoft Global ML Building Footprints (CDLA Permissive 2.0)',
  license: 'ODbL-1.0',
  copyright: 'https://www.openstreetmap.org/copyright',
  sources: {
    osm: indiana,
    microsoft: {
      url: 'https://github.com/microsoft/GlobalMLBuildingFootprints',
      release: '2026-11-12',
      quadkeys: ['032000103', '032000121'],
      license: 'CDLA-Permissive-2.0.txt',
    },
  },
}

async function extract() {
  if (!existsSync(pbf)) {
    const response = await fetch(indiana.url, { signal: AbortSignal.timeout(600000) })
    if (!response.ok) throw Error(`Indiana extract HTTP ${response.status}`)
    const partial = '.cache/metro-indiana.pbf.part'
    await pipeline(response.body, createWriteStream(partial))
    if (digest(readFileSync(partial)) !== indiana.sha256) throw Error('Damaged Indiana PBF download')
    renameSync(partial, pbf)
  }
  if (digest(readFileSync(pbf)) !== indiana.sha256) throw Error('Expected 2026-12-11 Indiana PBF')
  for (const name of ['parks', 'buildings', 'frontage']) {
    const result = spawnSync(
      'uv',
      [
        'run',
        '--no-project',
        '--python',
        '3.12',
        '--with',
        'osmium==4.4.0',
        '--with',
        'shapely==2.2.0',
        'python',
        `tools/metro/${name}.py`,
      ],
      { stdio: 'inherit' },
    )
    if (result.error) throw result.error
    if (result.status !== 0) throw Error(`Extraction failed for ${name}`)
  }
}

// Preserve complete NDJSON records, even at a part boundary. The region data
// stays available for offline builds after dated Geofabrik extracts roll off.
function archive(name) {
  const data = readFileSync(`.cache/metro-${name}.ndjson`)
  if (!data.length || data.at(-1) !== 10) throw Error(`Incomplete ${name} extract`)
  const parts = []
  for (let start = 0; start < data.length;) {
    const newline = data.indexOf(10, start + 24000000)
    const end = newline < 0 ? data.length : newline + 1
    const packed = gzipSync(data.subarray(start, end), { level: 6 })
    if (packed.length > 20000000) throw Error('Source part exceeds 20 MB')
    const file = `${name}.${parts.length}.ndjson.gz`
    writeFileSync(directory + '/' + file, packed)
    parts.push({ file, sha256: digest(packed) })
    start = end
  }
  return parts
}

export async function inputs(mode) {
  const regionBytes = readFileSync(region)
  if (mode === '--refresh' || mode === '--snapshot') {
    mkdirSync(directory, { recursive: true })
    if (mode === '--refresh') await extract()
    const layers = {
      buildings: archive('buildings'),
      landuse: archive('landuse'),
      parks: archive('parks'),
    }
    writeFileSync(
      source,
      JSON.stringify({ ...credits, region: JSON.parse(regionBytes), layers }, null, 2) + '\n',
    )
  }
  const snapshot = JSON.parse(readFileSync(source, 'utf8'))
  if (JSON.stringify(JSON.parse(regionBytes)) !== JSON.stringify(snapshot.region)) {
    throw Error('Region and snapshot differ. Regenerate with --refresh.')
  }
  function* rows(layer) {
    for (const { file, sha256 } of snapshot.layers[layer]) {
      const bytes = readFileSync(directory + '/' + file)
      if (digest(bytes) !== sha256) throw Error(`Corrupt metro snapshot ${file}`)
      for (const line of gunzipSync(bytes).toString('utf8').trimEnd().split('\n')) yield JSON.parse(line)
    }
  }
  return { region: snapshot.region, rows }
}
