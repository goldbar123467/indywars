import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { pass } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { SkyMesh } from 'three/addons/objects/SkyMesh.js'
import type { Pose } from '../gameplay/drive'
import { wrap } from '../gameplay/drive'
import type { Car } from '../physics/car'
import { views, type Shot } from '../debug/bookmarks'

export const presets = { Low: 1, Medium: 0.9, High: 1, Ultra: 1, Custom: 1 }
export type Preset = keyof typeof presets
export async function createView(canvas: HTMLCanvasElement, car: T.Group, query: URLSearchParams) {
  const renderer = new T.WebGPURenderer({
    canvas,
    forceWebGL: query.get('backend') === 'webgl',
    antialias: true,
    trackTimestamp: true,
    powerPreference: 'high-performance',
  })
  await renderer.init()
  const gpu = 'isWebGPUBackend' in renderer.backend
  const timestamps = gpu
    ? renderer.hasFeature('timestamp-query')
    : 'hasTimestamp' in renderer.backend && renderer.backend.hasTimestamp
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(58, 1, 0.22, 4000)
  const sky = new SkyMesh()
  sky.scale.setScalar(3600)
  sky.cloudCoverage.value = 0.38
  sky.cloudDensity.value = 0.46
  sky.cloudSpeed.value = 0
  sky.turbidity.value = 3
  sky.rayleigh.value = 1.64
  const sun = new T.DirectionalLight(0xffebcd, 3.35)
  const hemi = new T.HemisphereLight(0xe3f2ff, 0xefdbcc, 1.78)
  const fog = (scene.fog = new T.FogExp2(0xc8dcef, 0.00148))
  scene.add(sky, sun, sun.target, hemi, car)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -110,
    right: 110,
    bottom: -110,
    top: 110,
    near: 0.5,
    far: 660,
  })
  sun.shadow.normalBias = 0.055
  sun.shadow.bias = -0.00018
  sun.shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const aces = query.get('tone') !== 'agx'
  renderer.toneMapping = aces ? T.ACESFilmicToneMapping : T.AgXToneMapping
  renderer.toneMappingExposure = 1.01
  const pipeline = new T.RenderPipeline(renderer)
  const color = pass(scene, camera).getTextureNode('output')
  const glow = color.add(bloom(color, 0.21, 0.45, 1.18))
  pipeline.outputNode = glow
  const state = {
    backend: gpu ? 'WebGPU' : 'WebGL2',
    preset: (query.get('preset') === 'Low' ? 'Low' : 'High') as Preset,
    scale: 1,
    bloom: true,
    wire: false,
    aces,
    gpuMs: 0,
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * state.scale)
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  function quality(preset: Preset) {
    state.preset = preset
    state.scale = presets[preset]
    renderer.shadowMap.enabled = preset !== 'Low'
    toggleBloom(preset !== 'Low')
    resize()
  }
  function toggleBloom(on: boolean) {
    state.bloom = on
    pipeline.outputNode = on ? glow : color
    pipeline.needsUpdate = true
  }
  function toggleWire() {
    state.wire = !state.wire
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh && obj !== sky) obj.material.wireframe = state.wire
    })
  }
  function toggleTone() {
    state.aces = !state.aces
    renderer.toneMapping = state.aces ? T.ACESFilmicToneMapping : T.AgXToneMapping
    pipeline.needsUpdate = true
  }
  quality(state.preset)
  window.addEventListener('resize', resize)
  car.getObjectByName('COL_chassis')!.visible = false
  car.traverseVisible((obj) => {
    if (obj instanceof T.Mesh) obj.receiveShadow = obj.castShadow = true
  })
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((n) => car.getObjectByName('wheel_' + n)!)
  const lamps = new Set<T.MeshStandardMaterial>()
  car.traverseVisible((obj) => {
    if (obj instanceof T.Mesh && obj.material.name === 'EMIS_tail') lamps.add(obj.material)
  })
  let follow = 0,
    measuring = false
  const solar = new T.Vector3()
  function draw(p: Pose, driver: Car, shot: Shot, orbit: number, dt: number, snap: boolean) {
    const { x, z, yaw } = p
    car.position.set(x, 0.013, z)
    car.rotation.y = yaw
    for (const mat of lamps) mat.emissiveIntensity = driver.braking ? 3.1 : 0.35
    wheels.forEach((w, i) => w.rotation.set(driver.spin, i < 2 ? driver.steer : 0, 0, 'YXZ'))
    const { eye, target } = views[shot]
    follow = snap ? yaw : follow + wrap(yaw - follow) * (1 - Math.exp(-dt * 8.5))
    if (eye && target) {
      camera.position.fromArray(eye)
      camera.lookAt(target[0], target[1], target[2])
    } else {
      const angle = follow + orbit
      const d = 7.34 + Math.min(1.1, Math.abs(driver.speed) * 0.043)
      const ray = new R.Ray({ x, y: 1.42, z }, { x: Math.sin(angle), y: 0, z: Math.cos(angle) })
      const block = driver.world.castRay(ray, d + 0.5, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC)
      const arm = block ? Math.max(0.35, block.timeOfImpact - 0.48) : d
      const clear = Math.min(1, arm / d)
      camera.position.set(
        x + Math.sin(angle) * arm,
        2.89 + (1 - clear) * 0.56,
        z + Math.cos(angle) * arm,
      )
      camera.lookAt(
        x - Math.sin(angle) * 4 * clear,
        0.71 + clear * 1.01,
        z - Math.cos(angle) * 4 * clear,
      )
    }
    fog.density = shot === 'mile_square' ? 0.00034 : shot === 'circle_noon' ? 0.00091 : 0.00124
    sky.position.copy(camera.position)
    const golden = shot === 'circle_golden'
    solar.set(golden ? -0.87 : 0.24, golden ? 0.38 : 1.0, golden ? 0.24 : 0.57).normalize()
    sky.sunPosition.value.copy(solar)
    sun.color.set(golden ? 0xffb367 : 0xffebcd)
    sun.target.position.set(Math.round(x / 4) * 4, 0, Math.round(z / 4) * 4)
    sun.position.copy(sun.target.position).addScaledVector(solar, 360)
    pipeline.render()
    if (timestamps && !measuring) {
      measuring = true
      renderer
        .resolveTimestampsAsync()
        .then((time) => {
          state.gpuMs = time || 0
        })
        .finally(() => {
          measuring = false
        })
    }
  }
  let windowMs = 0,
    count = 0
  function adapt(ms: number) {
    if (state.preset !== 'High' && state.preset !== 'Low') return
    const target = state.preset === 'High' ? 1000 / 60 : 1000 / 30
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
  return { renderer, scene, quality, toggleBloom, toggleWire, toggleTone, draw, state, resize, adapt }
}
export type View = Awaited<ReturnType<typeof createView>>
