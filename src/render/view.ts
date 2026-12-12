import * as T from 'three/webgpu'
import type { Pose } from '../gameplay/drive'
import type { Car } from '../physics/car'
import type { MapData } from '../world/assets'
import type { Shot } from '../debug/bookmarks'
import { cameraRig } from './camera'
import { roadDecals } from './decals'
import { atmosphere } from './atmosphere'
import { citySurfaces } from './surfaces'
import { postProcessing } from './post'
import { graphicsOptions, bookmark as setLighting, presets, type Preset } from './options'
export { filters, seasons, weatherTypes, presets, type Preset } from './options'

export async function createView(canvas: HTMLCanvasElement, car: T.Group, query: URLSearchParams) {
  const renderer = new T.WebGPURenderer({
    canvas,
    forceWebGL: query.get('backend') === 'webgl',
    antialias: false,
    trackTimestamp: true,
    powerPreference: 'high-performance',
  })
  await renderer.init()
  const gpu = 'isWebGPUBackend' in renderer.backend
  const state = graphicsOptions(query, gpu)
  const scene = new T.Scene()
  scene.add(car)
  const rig = cameraRig(canvas, state)
  const camera = rig.camera
  const world = atmosphere(scene, renderer, state)
  const decals = roadDecals(scene, state)
  const { prepare, shoreline } = citySurfaces(state, world.signals)
  function lamps(posts: number[][], map?: MapData) {
    world.lamps(posts)
    if (map) shoreline(map)
  }
  const bookmark = (shot: string) => setLighting(state, shot, query)
  bookmark(query.get('shot') || 'drive')
  const post = await postProcessing(renderer, scene, camera, state, world.signals)
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * state.scale)
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    world.refresh()
  }
  let detect = !query.has('preset') && !query.has('shot')
  function quality(preset: Preset, auto = false) {
    if (!auto) detect = false
    state.preset = preset
    if (preset !== 'Custom') {
      const low = preset === 'Low',
        high = preset === 'High' || preset === 'Ultra'
      state.scale = presets[preset]
      state.dynamic = low || preset === 'High'
      state.bloom = !low
      Object.assign(state.effects, {
        shadows: !low,
        ao: high,
        ssr: high,
        bloom: !low,
        aa: true,
        motionBlur: false,
        dof: true,
        lut: true,
        vignette: true,
        dirt: high,
        grain: !low,
        aberration: high,
        sharpen: !low,
        particles: true,
        fog: true,
      })
    }
    resize()
  }
  function setEffect(name: string, on: boolean) {
    if (!Object.hasOwn(state.effects, name)) return
    detect = false
    state.effects[name] = on
    if (name === 'bloom') state.bloom = on
  }
  function toggleBloom(on: boolean) {
    setEffect('bloom', on)
  }
  function toggleWire() {
    state.wire = !state.wire
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh && obj !== world.sky && !Array.isArray(obj.material))
        obj.material.wireframe = state.wire
    })
  }
  function toggleTone() {
    state.aces = !state.aces
  }
  quality(state.preset, true)
  window.addEventListener('resize', resize)

  const hooks: { camera?: () => void } = {}
  function draw(p: Pose, driver: Car, shot: Shot, orbit: number, dt: number, snap: boolean) {
    state.title = shot === 'title'
    rig.update(p, driver, shot, orbit, dt, snap)
    hooks.camera?.()
    const near = camera.position.y > 22 ? Math.max(1, Math.round(camera.position.y * 0.12)) : 0.26
    if (camera.near !== near) {
      camera.near = near
      camera.updateProjectionMatrix()
      world.refresh()
    }
    decals(p, driver, snap, world.signals.clock.value)
    world.update(camera, shot)
    post.render()
  }
  async function capture() {
    const out = document.createElement('canvas')
    const high = state.preset === 'High' || state.preset === 'Ultra'
    const ratio = Math.min(devicePixelRatio, 1.5)
    const sample = Math.min(ratio * (high ? 1.5 : 1), 4096 / Math.max(innerWidth, innerHeight))
    const oldRatio = renderer.getPixelRatio()
    try {
      renderer.setPixelRatio(sample)
      post.render()
      out.width = Math.round(innerWidth * Math.min(ratio, sample))
      out.height = Math.round(innerHeight * Math.min(ratio, sample))
      const ctx = out.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(canvas, 0, 0, out.width, out.height)
    } finally {
      renderer.setPixelRatio(oldRatio)
    }
    const file = await new Promise<Blob>((resolve, reject) =>
      out.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('PNG capture failed'))),
        'image/png',
      ),
    )
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'Circle-City-' + new Date().toISOString().replaceAll(':', '-') + '.png'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }
  let windowMs = 0,
    count = 0,
    benchmark = 0,
    frames = 0
  function adapt(ms: number) {
    if (state.photo || document.hidden || ms <= 0 || ms > 500) return
    if (detect) {
      benchmark += ms
      frames++
      if (benchmark < 3000) return
      detect = false
      const frameCost = benchmark / frames
      if (frameCost > 38) quality('Low', true)
      else if (!gpu && frameCost < 13) quality('High', true)
      return
    }
    if (!state.dynamic) return
    const target = state.preset === 'Low' ? 1000 / 30 : 1000 / 60
    count++
    windowMs += ms
    if (windowMs < 1350) return
    const cost = windowMs / count
    count = windowMs = 0
    const next =
      cost > target * 1.08
        ? Math.max(0.5, state.scale - 0.1)
        : cost < target * 0.85
          ? Math.min(1, state.scale + 0.05)
          : state.scale
    if (next !== state.scale) {
      state.scale = next
      resize()
    }
  }
  return {
    hooks,
    renderer,
    scene,
    camera,
    quality,
    toggleBloom,
    toggleWire,
    toggleTone,
    draw,
    state,
    resize,
    adapt,
    advance: world.advance,
    photo: rig.photo,
    prepare,
    lamps,
    capture,
    bookmark,
    setEffect,
  }
}
export type View = Awaited<ReturnType<typeof createView>>
