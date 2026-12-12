import * as T from 'three/webgpu'
import {
  Fn,
  cameraPosition,
  float,
  fog,
  fract,
  hash,
  instanceIndex,
  instancedArray,
  mix,
  positionWorld,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { SkyMesh } from 'three/addons/objects/SkyMesh.js'
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js'
import { weatherSignals, streetlights } from './surfaces'
import type { Graphics } from './options'

function precipitation(
  scene: T.Scene,
  renderer: T.WebGPURenderer,
  state: Graphics,
  s: ReturnType<typeof weatherSignals>,
) {
  const count = 8600
  const gpu = state.backend === 'WebGPU'
  const particles = instancedArray(count, 'vec3')
  const origin = uniform(new T.Vector3())
  const drift = uniform(new T.Vector3())
  const volume = vec3(38, 24, 38)
  // The same analytic fall trajectory is evaluated in a compute dispatch or the fallback vertex shader.
  const seeds = vec3(hash(instanceIndex), hash(instanceIndex.add(13191)), hash(instanceIndex.add(71271)))
  const position = seeds.add(drift.sub(origin).div(volume)).fract().sub(0.5).mul(volume).add(origin)
  const compute = Fn(() => {
    particles.element(instanceIndex).assign(position)
  })().compute(count)
  const material = new T.SpriteNodeMaterial({ transparent: true, depthWrite: false })
  material.positionNode = gpu ? particles.toAttribute() : position
  material.colorNode = vec3(0.76, 0.88, 1)
  material.opacityNode = smoothstep(0, 0.43, float(0.5).sub(uv().sub(0.5).length())).mul(
    s.rain.mul(0.42).add(s.snow.mul(0.96)),
  )
  material.scaleNode = mix(vec2(0.066, 0.066), vec2(0.022, 0.58), s.rain)
  material.rotationNode = s.rain.mul(0.16)
  const spray = new T.Sprite(material)
  spray.frustumCulled = false
  spray.visible = false
  scene.add(spray)
  return (camera: T.Camera) => {
    const flakes = state.weather === 'snow'
    spray.visible = state.effects.particles && state.particles > 0 && (flakes || s.rain.value > 0)
    if (!spray.visible) return
    const cap = state.preset === 'Low' ? 1400 : state.preset === 'Medium' ? 4200 : count
    spray.count = Math.min(count, Math.round(cap * state.particles))
    origin.value.copy(camera.position)
    const t = s.clock.value
    drift.value.set(
      flakes ? t + 0.4 * Math.sin(t) : 3.2 * t,
      flakes ? -1.34 * t : -19.4 * t,
      flakes ? Math.sin(0.8 * t) * 0.36 : 0.51 * t,
    )
    if (gpu) renderer.compute(compute)
  }
}

const leafColors: Record<string, [number, number, number]> = {
  summer: [1, 1, 1],
  spring: [1.27, 1.34, 0.92],
  fall: [4.7, 0.65, 0.18],
  winter: [1.34, 0.73, 0.61],
}
export function atmosphere(scene: T.Scene, renderer: T.WebGPURenderer, state: Graphics) {
  const s = weatherSignals()
  const sky = new SkyMesh()
  sky.scale.setScalar(3900)
  sky.cloudSpeed.value = 0
  sky.turbidity.value = 3
  sky.rayleigh.value = 1.62
  const direction = positionWorld.sub(cameraPosition).normalize()
  const grid = direction.mul(332)
  const stellar = fract(
    grid
      .floor()
      .dot(vec3(38.458, 18.64, 79.591))
      .sin()
      .mul(1291.89),
  )
  const star = smoothstep(0.996, 1, stellar).mul(
    smoothstep(0.16, 0.32, float(0.5).sub(grid.fract().sub(0.5).length())),
  )
  const moonAxis = uniform(new T.Vector3())
  const disk = direction.dot(moonAxis).max(0)
  const moon = smoothstep(0.99978, 0.999825, disk).mul(2.6).add(disk.pow(124).mul(0.12))
  const dusk = mix(
    vec3(0.059, 0.091, 0.175),
    vec3(0.0028, 0.007, 0.031),
    smoothstep(0, 0.58, direction.y),
  )
  const cover = uniform(0),
    flash = uniform(0)
  const nightSky = dusk.add(star.add(moon).mul(cover.oneMinus()))
  const daylight = (sky.material.colorNode as T.Node<'vec4'>).rgb.mul(vec3(0.52, 0.64, 0.83)).min(3.8)
  const clouds = mix(vec3(0.36, 0.45, 0.56), vec3(0.04, 0.058, 0.123), s.night)
  const dome = mix(daylight, nightSky, s.night)
  sky.material.colorNode = vec4(mix(dome, clouds, cover.mul(0.68)).add(flash), 1)
  const hemi = new T.HemisphereLight(0xe3f2ff, 0xefdccd, 1.42)
  // Integrate an exponential density profile along the view ray. The uniform
  // background portion keeps distant rooftops in the same air as the street.
  const density = uniform(0.00118),
    mist = uniform(new T.Vector3()),
    mistColor = new T.Color()
  const lowPoint = positionWorld.y.min(cameraPosition.y).max(0)
  const delta = positionWorld.y.sub(cameraPosition.y).abs().mul(0.017).max(0.0005)
  const layer = lowPoint.mul(-0.017).exp().mul(delta.negate().exp().oneMinus()).div(delta)
  const path = positionWorld.sub(cameraPosition).length().mul(density).mul(layer.mul(0.67).add(0.33))
  const scatter = direction
    .dot(sky.sunPosition)
    .max(0)
    .pow(8)
    .mul(s.night.oneMinus())
    .mul(cover.oneMinus())
  scene.fogNode = fog(
    mist.add(vec3(0.21, 0.132, 0.057).mul(scatter)).add(flash),
    path.mul(path).negate().exp().oneMinus(),
  )
  const street = streetlights(scene, s)
  const particles = precipitation(scene, renderer, state, s)
  const probeScene = new T.Scene()
  const domeMesh = new T.Mesh(sky.geometry, sky.material)
  domeMesh.scale.copy(sky.scale)
  probeScene.add(domeMesh)
  const rt = new T.CubeRenderTarget(64, { type: T.HalfFloatType })
  const probe = new T.CubeCamera(0.1, 4700, rt)
  scene.environment = rt.texture
  scene.add(sky, hemi)
  const solar = new T.Vector3(),
    tint = new T.Color()
  let sun = new T.DirectionalLight(),
    csm: CSMShadowNode | undefined
  let lastProbe = '',
    lastShadow = '',
    lastFov = 0,
    stormTimer = 4,
    delay = 0
  function shadows() {
    const enabled = state.effects.shadows
    const size = state.preset === 'Ultra' ? 3072 : state.preset === 'Medium' ? 1024 : 2048
    const key = enabled ? state.preset : 'off'
    if (lastShadow === key) return
    lastShadow = key
    scene.remove(sun, sun.target)
    csm?.dispose()
    csm = undefined
    sun.dispose()
    sun = new T.DirectionalLight()
    scene.add(sun, sun.target)
    sun.castShadow = enabled
    renderer.shadowMap.enabled = enabled
    renderer.shadowMap.type = T.PCFShadowMap
    sun.shadow.mapSize.set(size, size)
    Object.assign(sun.shadow.camera, { left: -88, right: 88, bottom: -88, top: 88, near: 0.4, far: 800 })
    sun.shadow.bias = -0.00021
    sun.shadow.normalBias = 0.058
    sun.shadow.camera.updateProjectionMatrix()
    if (enabled && state.backend === 'WebGPU' && size > 1024) {
      const ultra = state.preset === 'Ultra'
      csm = new CSMShadowNode(sun, {
        cascades: ultra ? 3 : 2,
        mode: 'practical',
        maxFar: ultra ? 315 : 185,
        lightMargin: 240,
      })
      csm.fade = true
      // r187 AnalyticLightNode reads the custom node from LightShadow.
      Object.assign(sun.shadow, { shadowNode: csm })
    }
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh && !Array.isArray(obj.material)) obj.material.needsUpdate = true
    })
  }
  function advance(dt: number) {
    state.hour = (state.hour + dt / 60) % 24
    s.clock.value += dt
    flash.value *= Math.exp(-dt * 11)
    if (delay > 0 && (delay -= dt) <= 0) window.dispatchEvent(new Event('thunder'))
    if (state.weather !== 'thunderstorm') return
    stormTimer -= dt
    if (stormTimer < 0) {
      const distance = 320 + Math.random() * 975
      delay = distance / 343
      flash.value = state.reduceMotion ? 0 : 425 / distance
      stormTimer = 5 + Math.random() * 12
    }
  }
  function update(camera: T.PerspectiveCamera, shot: string) {
    shadows()
    if (csm?.camera && Math.abs(lastFov - camera.fov) > 0.5) {
      csm.updateFrustums()
      lastFov = camera.fov
    }
    const { weather, season, filter } = state
    const storm = weather === 'thunderstorm',
      snow = weather === 'snow'
    const golden = filter === 'Golden Hour Hoosier'
    const hour = golden ? 17.25 : state.hour
    const theta = ((hour - 6) * Math.PI) / 12
    const altitude = Math.sin(theta)
    const day = T.MathUtils.smoothstep(altitude, -0.146, 0.132)
    const warmth = 1 - T.MathUtils.smoothstep(altitude, 0.04, 0.58)
    const night = 1 - day
    const haze =
      weather === 'fog'
        ? 0.0064
        : storm
          ? 0.0034
          : snow
            ? 0.00314
            : weather === 'rain'
              ? 0.00232
              : filter === 'Lake Effect'
                ? 0.002
                : 0.00124
    s.rain.value = storm || weather === 'rain' ? 1 : 0
    s.snow.value = snow ? 1 : season === 'winter' ? 0.45 : 0
    s.night.value = night
    s.lit.value =
      (1 - T.MathUtils.smoothstep(altitude, -0.02, 0.24)) * (hour > 1 && hour < 5 ? 0.29 : 0.68)
    s.leaves.value.set(...(leafColors[season] ?? leafColors.summer))
    s.wind.value = state.reduceMotion ? 0 : storm ? 2.5 : 1
    cover.value = storm ? 0.98 : weather === 'clear' ? 0 : snow ? 0.84 : 0.7
    sky.position.copy(camera.position)
    sky.cloudCoverage.value = 0.29 + cover.value * 0.6
    sky.cloudDensity.value = 0.44 + cover.value * 0.42
    solar.set(Math.cos(theta), Math.max(0.025, altitude), 0.46).normalize()
    if (state.title) solar.set(0.68, 0.83, 0.41).normalize()
    sky.sunPosition.value.copy(solar)
    moonAxis.value.set(-Math.cos(theta), Math.max(0.07, -altitude), -0.24).normalize()
    sun.target.position.set(
      Math.round(camera.position.x / 4) * 4,
      0,
      Math.round(camera.position.z / 4) * 4,
    )
    sun.position.copy(sun.target.position).addScaledVector(day < 0.5 ? moonAxis.value : solar, 350)
    sun.color
      .set(0xffeacf)
      .lerp(tint.set(0xff9c50), state.title ? 0.69 : warmth)
      .lerp(tint.set(0x98bcff), night)
    sun.intensity =
      (3.31 - 0.55 * warmth) * day * (1 - cover.value * 0.91) + night * 0.31 + flash.value * 3
    hemi.color.set(0xe1f0ff).lerp(tint.set(0xa1beff), night)
    hemi.groundColor.set(0xedd6c8).lerp(tint.set(0x8f80b9), night)
    hemi.intensity = day * (1.28 + cover.value * 0.26) + night * 0.75 + flash.value * 2.9
    scene.environmentIntensity = (state.title ? 0.19 : 0.1 + 0.025 * cover.value) * day + 0.65 * night
    mistColor.set(0xc6dcef).lerp(tint.set(0xf6bc90), warmth).lerp(tint.set(0x34456a), night)
    mistColor.lerp(tint.set(night > 0.5 ? 0x1d2a4e : 0x99aec4), cover.value * 0.84)
    mist.value.set(mistColor.r, mistColor.g, mistColor.b)
    density.value = state.effects.fog
      ? shot === 'mile_square'
        ? 0.00034
        : shot === 'circle_noon'
          ? 0.00091
          : haze
      : 0
    const probeKey = [Math.round(hour * 5), weather, season, state.title].join('/')
    if (lastProbe !== probeKey) {
      probe.update(renderer, probeScene)
      lastProbe = probeKey
    }
    street.update(camera, state)
    particles(camera)
  }
  return {
    sky,
    signals: s,
    lamps: street.lamps,
    update,
    advance,
    refresh: () => {
      if (csm?.camera) csm.updateFrustums()
    },
  }
}
