import { readFileSync, statSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
const base = 'public/assets/'
const manifest = JSON.parse(readFileSync(base + 'manifest.json'))
const limits = { cone: 2000, barrel: 2000, coupe: 40000, downtown: 850000 }
for (const key of [...Object.keys(limits), 'map']) {
  const { file, tris, bytes, colliders } = manifest[key]
  const payload = readFileSync(base + file)
  assert.equal(bytes, payload.length)
  assert(file.includes(createHash('sha256').update(payload).digest('hex').slice(0, 12)), file)
  if (key !== 'map') {
    assert(tris >= 50 && tris <= limits[key], key + ' has ' + tris + ' triangles')
    assert(colliders.length > 0, 'Missing proxy for ' + key)
  }
  console.log(file, bytes, 'bytes', tris ?? 0, 'tris')
}
const total = readdirSync(base).reduce((sum, file) => {
  const size = statSync(base + file).size
  assert(size <= 20e6, file)
  return sum + size
}, 0)
assert(total <= 400e6)
console.log('Assets:', total, 'bytes')
