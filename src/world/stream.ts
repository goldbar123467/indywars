import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type { Collision, Packed, Reply, Request } from './decode.worker'
import type { Point } from './graph'
import { base, type Manifest, type MapData, type Tile } from './assets'

type Source = { key: string; url: string; bounds: number[]; bytes: number; retry: number }
type Part = Packed & { mesh?: T.Mesh; distance?: number }
type Chunk = {
  generation: number
  source: Source
  parts: Part[]
  pending: Collision[]
  colliders: R.Collider[]
}
type Decoder = { worker: Worker; task?: Request }
type Indexed = Tile & { file: string; bytes: number }
const vegetation = /^(Foliage|Tree|Grass|Leaf|Crown)/
const surface = /^(Roads|Ground|Buildings|Metro)/
const localLayers = ['streets', 'shops', 'greenery', 'vendors', 'buskers', 'bazaar', 'motors']
const depth = (p: Point, item: Point & { radius: number }) =>
  Math.hypot(item.x - p.x, item.z - p.z) - item.radius
function range(p: Point, bounds: number[]) {
  const [x, z, u, v] = bounds
  return Math.hypot(Math.max(0, x - p.x, p.x - u), Math.max(0, z - p.z, p.z - v))
}

function distanceTo(p: Point, source: Source) {
  const d = range(p, source.bounds)
  // The two L-shaped regions share their bounding boxes with the center.
  // Only the center pack supplies the Mile Square. County tiles have a
  // matching hole because the resident shell already includes those blocks.
  if (source.key === 'detail_east') return Math.max(d, Math.min(480 - p.x, 530 - p.z))
  if (source.key === 'detail_west') return Math.max(d, Math.min(530 + p.x, 530 - p.z))
  if (/^detail_\d/.test(source.key))
    return Math.max(d, Math.min(1100 - Math.abs(p.x), 1060 - Math.abs(p.z)))
  return d
}

export class Stream {
  readonly chunks = new Map<string, Chunk>()
  private assetRoot = new URL(base, document.baseURI)
  private sources: Source[] = []
  private decoders: Decoder[] = []
  private materials = new Map<string, T.MeshStandardMaterial>()
  private queue: Part[] = []
  private frame = 0
  private generation = 0
  private dirty = true
  private closed = false
  private last = { x: Infinity, z: Infinity }
  private abort = new AbortController()

  constructor(
    readonly scene: T.Scene,
    manifest: Manifest,
    readonly prepare: (o: T.Object3D) => void,
    readonly world: R.World,
    map: MapData,
  ) {
    for (const tile of map.tiles) {
      const entry = manifest[tile.key]
      if (!entry) continue
      this.sources.push({
        key: tile.key,
        bounds: tile.bounds,
        bytes: entry.bytes,
        retry: 0,
        url: new URL(entry.file, this.assetRoot).href,
      })
    }
    for (const name of [...localLayers, 'metro', 'sites']) void this.index(name)
    const count = navigator.hardwareConcurrency >= 6 ? 2 : 1
    for (let i = 0; i < count; i++) this.decoders.push(this.decoder())
  }

  private async index(folder: string) {
    try {
      const root = new URL('../' + folder + '/', this.assetRoot)
      const response = await fetch(new URL('index.json', root), { signal: this.abort.signal })
      if (!response.ok) throw Error('HTTP ' + response.status)
      const { tiles }: { tiles: Indexed[] } = await response.json()
      if (this.closed) return
      for (const { key, file, bounds, bytes } of tiles) {
        this.sources.push({
          key: folder + '/' + key,
          bounds,
          bytes,
          retry: 0,
          url: new URL(file, root).href,
        })
      }
      this.dirty = true
    } catch (e) {
      if (!this.closed) console.warn('Optional world layer unavailable', folder, e)
    }
  }

  private decoder(): Decoder {
    const worker = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' })
    const slot: Decoder = { worker }
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (slot.task?.generation !== data.generation) return
      slot.task = undefined
      this.dirty = true
      const current = this.chunks.get(data.key)
      // A teleport can evict and request the same key before the old job completes.
      if (!current || current.generation !== data.generation) return
      if (data.error) {
        this.fail(current, data.error)
        return
      }
      current.parts = data.parts
      current.pending = data.collision.sort((a, b) => depth(this.last, b) - depth(this.last, a))
    }
    worker.onerror = (event) => {
      const active = slot.task && this.chunks.get(slot.task.key)
      if (active && active.generation === slot.task?.generation) this.fail(active, event.message)
      slot.task = undefined
      this.dirty = true
    }
    return slot
  }

  private fail(chunk: Chunk, message: string) {
    console.warn('District stream', chunk.source.key, message)
    chunk.source.retry = performance.now() + 15000
    this.unload(chunk)
  }

  private unload(chunk: Chunk) {
    for (const { mesh } of chunk.parts) {
      if (!mesh) continue
      this.scene.remove(mesh)
      mesh.geometry.dispose()
    }
    for (const c of chunk.colliders) this.world.removeCollider(c, false)
    this.chunks.delete(chunk.source.key)
  }

  private requestNearby(p: Point, radius: number) {
    const idle = this.decoders.filter((slot) => !slot.task)
    if (!idle.length) return
    const now = performance.now()
    const near = []
    for (const source of this.sources) {
      if (source.retry > now || this.chunks.has(source.key)) continue
      const d = distanceTo(p, source)
      if (d > radius + 245) continue
      // At a four-way tile seam, prefer the named district and the small
      // local site models over distant pieces of the county road grid.
      const priority = localLayers.includes(source.key.split('/', 1)[0])
        ? -125
        : /^detail_[a-z]/.test(source.key)
          ? -100
          : source.key.startsWith('sites/')
            ? -45
            : 0
      near.push({ source, score: d + priority + Math.min(38, source.bytes / 100000) })
    }
    near.sort((a, b) => a.score - b.score)
    // Do not split bandwidth between the immediate block and speculative
    // district downloads while the player is waiting for a new location.
    const loadingHere = this.decoders.some((slot) => {
      const source = slot.task && this.chunks.get(slot.task.key)?.source
      return source && distanceTo(p, source) < 150
    })
    for (let i = 0; i < idle.length && i < near.length; i++) {
      const { source } = near[i]
      if ((loadingHere || (i > 0 && near[0].score < 150)) && near[i].score > 200) break
      const { key, url } = source
      const generation = ++this.generation
      const slot = idle[i]
      slot.task = { key, url, generation }
      this.chunks.set(key, { generation, source, parts: [], pending: [], colliders: [] })
      slot.worker.postMessage(slot.task)
    }
  }

  private refresh(p: Point, radius: number, foliage: number) {
    this.last = { x: p.x, z: p.z }
    this.queue.length = 0
    for (const chunk of this.chunks.values()) {
      if (distanceTo(p, chunk.source) > radius + 490) {
        this.unload(chunk)
        continue
      }
      if (chunk.pending.length) continue
      for (const part of chunk.parts) {
        const d = depth(p, part)
        const plants = vegetation.test(part.name)
        const visible = plants ? foliage > 0 && d < radius * foliage : d < radius
        if (part.mesh) part.mesh.visible = visible
        else if (visible) {
          part.distance = Math.max(0, d) + (surface.test(part.name) ? 0 : plants ? 45 : 12)
          this.queue.push(part)
        }
      }
    }
    this.queue.sort((a, b) => b.distance! - a.distance!)
    this.requestNearby(p, radius)
    this.dirty = false
  }

  private upload(part: Part) {
    const g = new T.BufferGeometry()
    for (const [name, array, size, norm] of part.attributes)
      g.setAttribute(name, new T.BufferAttribute(array, size, norm))
    if (part.index) g.setIndex(new T.BufferAttribute(part.index, 1))
    const [x, y, z, r] = part.sphere
    g.boundingSphere = new T.Sphere(new T.Vector3(x, y, z), r)
    const flat = !g.hasAttribute('normal'),
      vertexColors = g.hasAttribute('color')
    const key = [part.mat, ...part.color, part.rough, part.metal, flat, vertexColors].join(',')
    let mat = this.materials.get(key)
    if (!mat) {
      mat = new T.MeshStandardMaterial({
        vertexColors,
        flatShading: flat,
        roughness: part.rough,
        metalness: part.metal,
        color: new T.Color().fromArray(part.color),
      })
      mat.name = part.mat
      this.materials.set(key, mat)
    }
    const mesh = new T.Mesh(g, mat)
    mesh.name = part.name
    mesh.matrix.fromArray(part.matrix)
    mesh.matrixAutoUpdate = false
    mesh.matrixWorldNeedsUpdate = true
    mesh.castShadow = mesh.receiveShadow = true
    this.prepare(mesh)
    // The low-poly suburban layer intentionally omits normals. Keep flat
    // shading without mutating any shared shader assigned by prepare().
    if (flat) mesh.material = mat
    part.mesh = mesh
    this.scene.add(mesh)
  }

  update(p: Point, radius: number, foliage: number) {
    if (this.closed) return
    const deadline = performance.now() + 2.5
    // Process collision first and time-slice larger regions. Never render
    // buildings until their corresponding static wall proxies are active.
    let count = 0
    for (const chunk of this.chunks.values()) {
      while (chunk.pending.length && count < 3) {
        const { vertices, indices } = chunk.pending.pop()!
        chunk.colliders.push(
          this.world.createCollider(R.ColliderDesc.trimesh(vertices, indices).setFriction(0.18)),
        )
        count++
        if (!chunk.pending.length) this.dirty = true
        if (performance.now() >= deadline) break
      }
      if (count >= 3 || performance.now() >= deadline) break
    }
    if (this.dirty || this.frame++ % 8 === 0 || Math.hypot(p.x - this.last.x, p.z - this.last.z) > 50)
      this.refresh(p, radius, foliage)
    for (
      let allowance = 8;
      allowance > 0 && this.queue.length && performance.now() < deadline;
      allowance--
    ) {
      this.upload(this.queue.pop()!)
    }
  }

  dispose() {
    this.closed = true
    this.abort.abort()
    for (const { worker } of this.decoders) worker.terminate()
    for (const chunk of this.chunks.values()) this.unload(chunk)
    for (const mat of this.materials.values()) mat.dispose()
    this.materials.clear()
    this.queue.length = 0
  }
}
