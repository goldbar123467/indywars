// Run "node tools/playable.mjs once" from the external five-minute heartbeat.
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { setTimeout as delay } from 'node:timers/promises'

process.chdir(join(import.meta.dirname, '..'))
const host = '127.0.0.1'
const port = 5180
const url = `http://${host}:${port}/`
const cache = '.cache/playable'
const objects = join(cache, 'objects')
const current = join(cache, 'current.json')
const progress = '.cache/playable-progress.txt'
mkdirSync(objects, { recursive: true })

function report(message) {
  const line = `${new Date().toISOString()} ${message}\n`
  writeFileSync(progress, line)
  process.stdout.write(line)
}

// Read once so the key and the stored bytes agree even while assets are being generated.
function store(bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex')
  const target = join(objects, hash)
  if (!existsSync(target)) {
    const temp = join(cache, randomUUID() + '.tmp')
    writeFileSync(temp, bytes)
    renameSync(temp, target)
  }
  return hash
}

function fingerprint() {
  const hash = createHash('sha256')
  const assets = new Map()
  const config =
    /^(index\.html|package(-lock)?\.json|vite\.config\..+|tsconfig.*\.json|\.env(\.local|\.production(\.local)?)?)$/
  for (const dir of ['src', 'public', '.']) {
    for (const name of readdirSync(dir, { recursive: dir !== '.' }).sort()) {
      if (dir === '.' && !config.test(name)) continue
      const file = dir + '/' + name
      if (!statSync(file).isFile()) continue
      const bytes = readFileSync(file)
      hash.update(file + '\0')
      if (dir === 'public') {
        const key = store(bytes)
        assets.set('/' + name.split(sep).join('/'), key)
        hash.update(key, 'hex')
      } else {
        hash.update(createHash('sha256').update(bytes).digest())
      }
    }
  }
  const revision = createHash('sha256')
    .update(JSON.stringify([...assets]))
    .digest('hex')
    .slice(0, 20)
  return { source: hash.digest('hex'), assets, prefix: '/snapshots/' + revision }
}

function snapshot() {
  return existsSync(current) ? JSON.parse(readFileSync(current, 'utf8')) : null
}

// Preserve old paths for workers, dynamic imports and map tiles requested by an older tab.
// The server only sees the new mapping once every file is in the immutable pool.
function publish(stage, { source, assets, prefix }) {
  const files = snapshot()?.files ?? {}
  for (const [path, key] of assets) {
    files[path] ??= key
    files[prefix + path] = key
    // The map uses VITE_ASSET_BASE as /assets, but audio and voices use it as the site root.
    if (/^\/(audio|voices)\//.test(path)) files[prefix + '/assets' + path] = key
  }
  const entries = readdirSync(stage, { recursive: true })
  if (!entries.includes('index.html')) throw Error('Build produced no index.html')
  for (const name of entries) {
    const path = join(stage, name)
    if (!statSync(path).isFile()) continue
    files['/' + name.split(sep).join('/')] = store(readFileSync(path))
  }
  const temp = join(cache, randomUUID() + '.tmp')
  writeFileSync(temp, JSON.stringify({ source, built: new Date().toISOString(), files }))
  renameSync(temp, current)
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.ktx2': 'image/ktx2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.gz': 'application/gzip',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain',
  '.cube': 'text/plain',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
}

let active
let version
function serve(req, res) {
  if (req.headers.host !== `${host}:${port}`) return res.writeHead(403).end()
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  res.setHeader('X-Circle-City-Playable', '1')
  if (req.url === '/_playable') return res.writeHead(204).end()
  let path
  try {
    path = decodeURIComponent(req.url.split('?')[0])
  } catch {
    return res.writeHead(400).end()
  }
  if (path === '/') path = '/index.html'
  const info = statSync(current, { throwIfNoEntry: false, bigint: true })
  if (!info) return res.writeHead(503).end()
  const key = `${info.ino}-${info.mtimeNs}`
  if (key !== version) {
    active = snapshot().files
    version = key
  }
  if (!Object.hasOwn(active, path)) return res.writeHead(404).end()
  const hash = active[path]
  const file = join(objects, hash)
  const { size } = statSync(file)
  const etag = '"' + hash + '"'
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('ETag', etag)
  if (req.headers['if-none-match'] === etag) return res.writeHead(304).end()
  res.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream')
  res.setHeader('Accept-Ranges', 'bytes')
  let start = 0
  let end = size - 1
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  if (range && (!req.headers['if-range'] || req.headers['if-range'] === etag)) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    if (range[1] && range[2]) end = Math.min(end, Number(range[2]))
    if (start > end) return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD' || !size) return res.end()
  pipeline(createReadStream(file, { start, end }), res, () => {})
}

async function available() {
  try {
    const response = await fetch(url + '_playable', {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(1500),
    })
    if (response.status === 204 && response.headers.get('x-circle-city-playable') === '1') return true
    throw Error(`Another service is using ${url}`)
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
    throw error
  }
}

async function ensureServer() {
  if (await available()) return
  execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$ErrorActionPreference = 'Stop'
     Start-Process -FilePath $env:PLAYABLE_NODE -WindowStyle Hidden -WorkingDirectory (Get-Location).Path -ArgumentList 'tools/playable.mjs','serve' -RedirectStandardOutput .cache/playable/server.log -RedirectStandardError .cache/playable/server.err`,
    ],
    { windowsHide: true, env: { ...process.env, PLAYABLE_NODE: process.execPath } },
  )
  for (let i = 0; i < 40; i++) {
    await delay(125)
    if (await available()) return
  }
  throw Error('Local server did not start. See .cache/playable/server.err')
}

async function update() {
  await ensureServer()
  const last = snapshot()
  const inputs = fingerprint()
  if (inputs.source === last?.source) {
    report(`Unchanged since ${last.built} · ${url}`)
    return
  }
  const stage = join(cache, 'stage-' + randomUUID())
  mkdirSync(stage)
  try {
    report(
      last ? `Building. Previous snapshot available at ${url}` : 'Building the first local snapshot.',
    )
    // Pin even unversioned manifests and playlists to the assets available at build time.
    process.env.VITE_ASSET_BASE = inputs.prefix + '/assets'
    const { build } = await import('vite')
    await build({ build: { outDir: stage, copyPublicDir: false, reportCompressedSize: false } })
    publish(stage, inputs)
    report(`Published ${inputs.source.slice(0, 10)} at ${url} Refresh when ready.`)
  } finally {
    rmSync(stage, { recursive: true, force: true, maxRetries: 3 })
  }
}

async function once() {
  // Heartbeats can overlap during a slow build. Recover a stale lock after a crash.
  const lock = join(cache, 'build.pid')
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, 'utf8'))
    try {
      process.kill(pid, 0)
      console.log('A snapshot build is already running.')
      return
    } catch (error) {
      if (error.code !== 'ESRCH') throw error
      rmSync(lock)
    }
  }
  writeFileSync(lock, String(process.pid), { flag: 'wx' })
  try {
    await update()
  } finally {
    rmSync(lock, { force: true })
  }
}

if (process.argv[2] === 'once') {
  try {
    await once()
  } catch (error) {
    console.error(error)
    const last = snapshot()
    report(
      `Update failed. ${last ? 'Last snapshot retained at ' + url : ''} ${error.message.split('\n')[0].slice(0, 180)}`,
    )
    process.exitCode = 1
  }
} else if (process.argv[2] === 'serve') {
  createServer((req, res) => {
    try {
      serve(req, res)
    } catch (error) {
      console.error(error)
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  }).listen(port, host, () => console.log(`Listening at ${url}`))
} else {
  throw Error('Usage: node tools/playable.mjs once')
}
