import { readFileSync, statSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { gunzipSync } from 'node:zlib'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

await MeshoptDecoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })

const castOnly = process.argv.includes('--cast-only')
const base = castOnly ? '.cache/cast/' : 'public/assets/'
const manifest = JSON.parse(readFileSync(base + 'manifest.json'))
const roads = new Set(['coupe', 'sedan', 'taxi', 'suv', 'ccpd', 'pickup', 'truck', 'bus', 'racer'])
const people = new Set([
  'player',
  'npc1',
  'npc2',
  'npc3',
  'npc4',
  'npc5',
  'npc6',
  'kit',
  'mags',
  'nell',
  'bea',
  'victor',
  'cass',
])
const clips = [
  'idle',
  'walk',
  'jog',
  'sprint',
  'turn',
  'jump_start',
  'jump',
  'fall',
  'land',
  'drive',
  'enter_L',
  'exit_L',
  'enter_R',
  'exit_R',
  'punch',
  'aim',
  'shoot',
  'hit',
  'knockdown',
  'get_up',
  'cower',
  'flee',
  'phone',
  'wave',
  'talk',
  'dance',
  'vault',
  'swim',
]
const fx = new Set(['marker', 'ring', 'light_pool', 'skid', 'scorch', 'particle'])

function read({ file, bytes }) {
  const payload = readFileSync(base + file)
  assert.equal(bytes, payload.length)
  assert(file.includes(createHash('sha256').update(payload).digest('hex').slice(0, 12)), file)
  return payload
}
function triangles(node) {
  return node
    .getMesh()
    .listPrimitives()
    .reduce((sum, primitive) => sum + primitive.getIndices().getCount() / 3, 0)
}
function budget(name, tris, min, max) {
  assert(
    tris >= min && tris <= max,
    name + ' has ' + tris + ' triangles outside [' + min + ', ' + max + ']',
  )
}

async function checkModel(key, entry, level = 0) {
  const { file, bytes, tris } = entry
  const root = (await io.readBinary(read(entry))).getRoot()
  assert(root.listExtensionsRequired().some((ext) => ext.extensionName === 'EXT_meshopt_compression'))
  assert.equal(root.listCameras().length, 0)
  assert.equal(root.listTextures().length, 0, 'Bake KTX2 textures before adding textured models')
  const names = new Set(root.listNodes().map((n) => n.getName()))
  const meshes = root.listNodes().filter((n) => n.getMesh())
  const render = meshes.filter((n) => !n.getName().startsWith('COL_'))
  assert.equal(
    render.reduce((n, m) => n + triangles(m), 0),
    tris,
    file + ' triangle count',
  )
  if (!level && !key.startsWith('detail_')) {
    assert(entry.colliders.length > 0, 'Missing proxy for ' + key)
    const proxies = new Set(meshes.filter((n) => n.getName().startsWith('COL_')).map((n) => n.getName()))
    assert.deepEqual(proxies, new Set(entry.colliders.map((c) => c.name)))
  }
  if (level === 2) {
    assert.equal(render.length, 1)
    const primitives = render[0].getMesh().listPrimitives()
    assert.equal(primitives.length, 1)
    assert(primitives[0].getAttribute('COLOR_0'), file + ' missing vertex colors')
    budget(key, tris, 50, 2000)
  } else if (roads.has(key)) {
    budget(file, tris, level ? 6000 : 20000, level ? 10000 : 40000)
    const required = [
      'body',
      'wheel_FL',
      'wheel_FR',
      'wheel_RL',
      'wheel_RR',
      'seat_driver',
      'exit_L',
      'exit_R',
      'light_head_L',
      'light_head_R',
      'light_brake',
      'light_reverse',
    ]
    if (key !== 'racer')
      required.push('hood', 'trunk', 'door_L', 'door_R', 'glass', 'interior', 'bumper_F', 'bumper_R')
    if (key === 'ccpd') required.push('light_siren_B', 'light_siren_R')
    for (const n of required) assert(names.has(n), file + ' missing vehicle node ' + n)
  } else if (people.has(key)) {
    budget(key, tris, 6000, 12000)
    assert.equal(root.listSkins().length, 1)
    const animations = new Set(root.listAnimations().map((a) => a.getName()))
    for (const clip of clips) assert(animations.has(clip), file + ' missing animation ' + clip)
  } else if (key === 'streets') {
    const props = render.filter((n) => !fx.has(n.getName()))
    assert(props.length >= 29, 'Street furniture, props and trees missing')
    for (const n of props) {
      budget(n.getName(), triangles(n), 50, 2000)
      assert.equal(n.getMesh().listPrimitives().length, 1, n.getName())
      assert(names.has('COL_' + n.getName()))
    }
    for (const id of fx) assert(names.has(id), 'Missing effect ' + id)
    assert.equal(props.filter((n) => n.getName().startsWith('tree_')).length, 4)
  } else if (key === 'downtown') {
    budget(key, tris, 50, 390000)
  } else if (key.startsWith('detail_')) {
    budget(key, tris, 1, 400000)
  } else {
    budget(key, tris, 50, 2000)
  }
  console.log(file, bytes, 'bytes', tris, 'tris')
}

for (const key of [...roads, ...people, 'cone', 'barrel', 'helicopter', 'streets']) {
  assert(manifest[key], 'Missing asset ' + key)
}
if (!castOnly) {
  assert(manifest.map && manifest.downtown)
  const map = JSON.parse(gunzipSync(read(manifest.map)))
  for (const { key } of map.tiles ?? []) assert(manifest[key], 'Missing tile ' + key)
  const startup = ['map', 'downtown', 'coupe', 'cone', 'barrel', 'player', 'streets'].reduce(
    (sum, key) => sum + manifest[key].bytes,
    statSync(base + 'manifest.json').size,
  )
  console.log('Initial model and map payload', startup, 'bytes')
  assert(startup <= 25e6, 'Initial model and map budget exceeded')
}
for (const [key, entry] of Object.entries(manifest)) {
  if (key === 'map') continue
  await checkModel(key, entry)
  if (roads.has(key) || people.has(key)) {
    assert.deepEqual(
      entry.lods.map((l) => l.level),
      roads.has(key) ? [0, 1, 2] : [0, 2],
    )
    assert.equal(entry.file, entry.lods[0].file)
    for (const lod of entry.lods.slice(1)) await checkModel(key, lod, lod.level)
  }
}
const total = readdirSync(base).reduce((sum, file) => {
  const size = statSync(base + file).size
  assert(size <= 20e6, file + ' exceeds 20 MB')
  return sum + size
}, 0)
assert(total <= 400e6)
console.log('Assets:', total, 'bytes')
