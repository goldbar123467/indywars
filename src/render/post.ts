import * as T from 'three/webgpu'
import {
  convertToTexture,
  emissive,
  float,
  fract,
  int,
  mix,
  mrt,
  normalView,
  output,
  pass,
  renderOutput,
  roughness,
  rtt,
  smoothstep,
  texture,
  texture3D,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
  velocity,
} from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { ssr } from 'three/addons/tsl/display/SSRNode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'
import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js'
import { lut3D } from 'three/addons/tsl/display/Lut3DNode.js'
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js'
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js'
import { base } from '../world/assets'
import { lutFiles } from './luts'
import type { Graphics } from './options'
import type { weatherSignals } from './surfaces'

// Render target names and query UIDs come directly from the r187 renderer.
// Fused fullscreen operations share a timing. Never attribute it to each effect.
class PassTimer extends T.InspectorBase {
  labels = new Map<string, string>()
  busy = false
  override beginRender(uid: string, scene: T.Scene, camera: T.Camera, target: T.RenderTarget) {
    if (this.busy) return
    const name = target?.texture.name || scene.name || ''
    const key = name.includes('Bloom')
      ? 'bloom'
      : name.includes('GTAO')
        ? 'ao'
        : name.includes('SSR')
          ? 'ssr'
          : name.includes('DepthOfField')
            ? 'dof'
            : name.includes('Sharpen')
              ? 'sharpen'
              : camera instanceof T.OrthographicCamera && scene.isScene
                ? 'shadows'
                : name.startsWith('aa')
                  ? 'aa'
                  : name.startsWith('motionBlur')
                    ? 'motionBlur'
                    : target
                      ? 'scene'
                      : 'composite'
    this.labels.set(uid, key)
  }
  measure(renderer: T.WebGPURenderer, state: Graphics) {
    if (this.busy) return
    this.busy = true
    const backend = renderer.backend as typeof renderer.backend & {
      hasTimestampQuery: (uid: string) => boolean
      getTimestamp: (uid: string) => number
    }
    renderer
      .resolveTimestampsAsync()
      .then((total) => {
        const costs: Record<string, number> = {}
        for (const [uid, key] of this.labels)
          if (backend.hasTimestampQuery(uid)) {
            costs[key] = (costs[key] ?? 0) + backend.getTimestamp(uid)
          }
        state.costs = costs
        state.gpuMs = total || 0
      })
      .finally(() => {
        this.labels.clear()
        this.busy = false
      })
  }
}

function dateStamp() {
  const frame = document.createElement('canvas')
  frame.width = 512
  frame.height = 96
  const c = frame.getContext('2d')!
  c.font = 'bold 56px monospace'
  c.fillStyle = '#ffdeb1'
  c.shadowColor = '#000'
  c.shadowBlur = 6
  c.fillText('JUL 04 1996', 10, 69)
  return texture(new T.CanvasTexture(frame))
}

export async function postProcessing(
  renderer: T.WebGPURenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  state: Graphics,
  s: ReturnType<typeof weatherSignals>,
) {
  const timer = new PassTimer()
  const timestamps =
    state.backend === 'WebGPU'
      ? renderer.hasFeature('timestamp-query')
      : 'hasTimestamp' in renderer.backend && renderer.backend.hasTimestamp
  if (timestamps) renderer.inspector = timer
  const loader = new LUTCubeLoader()
  const load = (name: string) => loader.loadAsync(base + lutFiles[name])
  const first = Object.hasOwn(lutFiles, state.filter) ? state.filter : 'Default'
  const grade = await load(first)
  const lut = texture3D(grade.texture3D)
  const loaded = new Map([[first, grade.texture3D]])
  const busy = new Set<string>()
  const pipeline = new T.RenderPipeline(renderer)
  pipeline.outputColorTransform = false
  const scenePass = pass(scene, camera, { samples: 0 })
  scenePass.setMRT(mrt({ output, normal: vec4(normalView, roughness), emissive, velocity }))
  const color = scenePass.getTextureNode('output')
  const depth = scenePass.getTextureNode('depth')
  const normal = scenePass.getTextureNode('normal')
  const glow = scenePass.getTextureNode('emissive')
  const movement = scenePass.getTextureNode('velocity')
  const plain = pass(scene, camera, { samples: 0 })
  const ambient = ao(depth, normal, camera)
  ambient.radius.value = 1.65
  ambient.thickness.value = 0.9
  ambient.samples.value = 8
  ambient.resolutionScale = 0.5
  // SSR samples the normal texture at multiple UVs. Do not swizzle the texture before passing it.
  const reflections = ssr(color, depth, normal as unknown as T.Node<'vec3'>, {
    camera,
    roughnessNode: normal.a,
    metalnessNode: smoothstep(0.12, 0.53, normal.a)
      .oneMinus()
      .mul(smoothstep(0.026, 0.075, normal.a))
      .mul(s.rain.mul(0.23).add(0.16)),
  })
  reflections.resolutionScale = 0.5
  reflections.quality.value = 0.42
  reflections.thickness.value = 0.36
  reflections.maxDistance.value = 78
  const strength = uniform(0.24)
  const highPass = bloom(
    vec4(glow.rgb.mul(0.85).add(color.rgb.sub(1.45).max(0).mul(0.22)).min(3.6), 1),
    strength,
    0.39,
    0.68,
  )
  highPass.setResolutionScale(0.5)
  const lightBloom = bloom(plain.getTextureNode().min(3.4), strength, 0.41, 1.4)
  lightBloom.setResolutionScale(0.5)
  const exposure = uniform(1),
    focus = uniform(8),
    aperture = uniform(1)
  const vhs = uniform(0),
    grain = uniform(0.01),
    borders = uniform(0),
    edge = uniform(0.22)
  const date = dateStamp(),
    pixels = uniform(new T.Vector2())
  let signature = ''
  const resources: T.Node[] = []
  const own = <N extends T.Node>(node: N) => {
    resources.push(node)
    return node
  }
  function compile(rich: boolean, blur: boolean, focusPass: boolean) {
    for (const old of resources) old.dispose()
    resources.length = 0
    const e = state.effects
    const beauty = rich ? scenePass : plain
    const source = beauty.getTextureNode('output')
    let rgb: T.Node<'vec3'> = source.rgb
    if (e.ao) rgb = rgb.mul(mix(float(0.48), float(1), ambient.getTextureNode().r))
    if (e.ssr) rgb = rgb.add(reflections.rgb)
    const glare = rich ? highPass : lightBloom
    if (e.bloom) rgb = rgb.add(glare.rgb)
    let image: T.Node = vec4(rgb, 1)
    if (e.aa) {
      const combined = own(rtt(image))
      image = own(fxaa(combined))
    }
    if (blur) {
      const input = own(rtt(image))
      input.name = 'aa'
      image = motionBlur(input, movement.xy.mul(0.36), int(8))
    }
    if (focusPass) {
      const input = own(rtt(image))
      input.name = blur ? 'motionBlur' : e.aa ? 'aa' : 'composite'
      image = own(dof(input, beauty.getViewZNode(), focus, float(2.6), aperture))
    }
    const pick = own(convertToTexture(image))
    pick.name = blur ? 'motionBlur' : e.aa ? 'aa' : 'composite'
    const st = uv(),
      center = st.sub(0.5),
      radius = center.dot(center)
    const wobble = st.y.mul(40).add(s.clock.mul(7)).sin().mul(0.0018).mul(vhs)
    const grid = st.mul(vec2(19, 12)).add(vec2(0, s.clock.mul(0.14)))
    const seed = fract(grid.floor().dot(vec2(13.5, 76.88)).sin().mul(3373.11))
    const drop = grid.fract().sub(0.5)
    const bead = smoothstep(0.26, 0.78, radius.mul(3))
      .mul(smoothstep(0.76, 0.99, seed))
      .mul(smoothstep(0.09, 0.18, drop.length()).oneMinus())
      .mul(s.rain)
    const at = st.add(vec2(wobble, 0)).add(drop.mul(bead.mul(0.07)))
    const shift = center
      .mul(radius)
      .mul(e.aberration ? 0.0029 : 0)
      .add(vec2(vhs.mul(0.0038), 0))
    const hdr = vec3(pick.sample(at.add(shift)).r, pick.sample(at).g, pick.sample(at.sub(shift)).b)
    const mapped = renderOutput(vec4(hdr.mul(exposure), 1), renderer.toneMapping, T.SRGBColorSpace)
    let display = e.lut
      ? (own(lut3D(mapped, lut, grade.size, 1)) as unknown as T.Node<'vec4'>).rgb
      : mapped.rgb
    if (e.vignette) display = display.mul(radius.mul(0.47).oneMinus())
    const speck = fract(st.mul(pixels).floor().dot(vec2(19.11, 89.73)).add(s.clock).sin().mul(43758.54))
    if (e.grain) display = display.add(speck.sub(0.5).mul(grain))
    if (e.dirt && e.bloom) display = display.add(glare.rgb.mul(seed.mul(radius).mul(0.046)))
    const scan = st.y.mul(pixels.y).mul(Math.PI).sin().mul(0.068).sub(0.09)
    display = display.mul(scan.mul(vhs).add(1)).add(bead.mul(0.07))
    const digits = date.sample(st.sub(vec2(0.06, 0.8)).div(vec2(0.235, 0.077)))
    display = mix(display, digits.rgb, digits.a.mul(vhs))
    display = display.mul(smoothstep(0.404, 0.406, center.y.abs()).mul(borders).oneMinus())
    const output = vec4(display.saturate(), 1)
    if (e.sharpen) {
      const frame = own(rtt(output))
      pipeline.outputNode = own(sharpen(frame, edge, true))
    } else pipeline.outputNode = output
    pipeline.needsUpdate = true
  }
  function render() {
    const e = state.effects
    const rich = e.ao || e.ssr || e.motionBlur || (state.backend === 'WebGPU' && state.preset === 'High')
    const blur = e.motionBlur && !state.reduceMotion && !state.photo
    const focusPass = e.dof && state.aperture > 0.01 && state.photo
    const key = [
      rich,
      blur,
      focusPass,
      state.aces,
      e.ao,
      e.ssr,
      e.aa,
      e.bloom,
      e.sharpen,
      e.dirt,
      e.grain,
      e.vignette,
      e.aberration,
      e.lut,
    ].join('/')
    if (key !== signature) {
      renderer.toneMapping = state.aces ? T.ACESFilmicToneMapping : T.AgXToneMapping
      compile(rich, blur, focusPass)
      signature = key
    }
    const look = state.filter
    if (loaded.has(look)) lut.value = loaded.get(look)!
    else if (lutFiles[look] && !busy.has(look)) {
      busy.add(look)
      load(look)
        .then(({ texture3D }) => loaded.set(look, texture3D))
        .catch(() => console.warn('Could not load grade', look))
    }
    renderer.getDrawingBufferSize(pixels.value)
    strength.value = look === 'Mass Ave Neon' ? 0.28 : look === 'Golden Hour Hoosier' ? 0.175 : 0.11
    edge.value = look === 'Race Day' ? 0.52 : 0.22
    vhs.value = look === "VHS '96" ? 1 : 0
    grain.value = state.grain * 0.084 + vhs.value * 0.038
    focus.value = state.focus
    aperture.value = state.aperture * 2.6
    exposure.value = state.exposure * 0.82
    borders.value = state.photo && state.borders ? 1 : 0
    pipeline.render()
    if (timestamps) timer.measure(renderer, state)
  }
  return { render }
}
