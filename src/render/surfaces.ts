import * as T from 'three/webgpu'
import {
  attribute,
  cameraNormalMatrix,
  cameraPosition,
  float,
  fract,
  mix,
  mx_noise_float,
  normalViewGeometry,
  normalWorldGeometry,
  positionLocal,
  positionWorld,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vertexColor,
} from 'three/tsl'
import type { Graphics } from './options'
import type { MapData } from '../world/assets'

export const weatherSignals = () => ({
  clock: uniform(0),
  night: uniform(0),
  rain: uniform(0),
  snow: uniform(0),
  leaves: uniform(new T.Vector3(1, 1, 1)),
  wind: uniform(1),
  lit: uniform(0),
})
type Signals = ReturnType<typeof weatherSignals>

// Canal and river strips only have bank vertices. Interpolate a signed
// cross-section coordinate before taking its magnitude in the fragment shader.
function bankCoordinates(mesh: T.Mesh, map?: MapData) {
  mesh.updateWorldMatrix(true, false)
  const pos = mesh.geometry.getAttribute('position')
  const data = new Float32Array(pos.count)
  const v = new T.Vector3()
  if (map)
    for (let index = 0; index < pos.count; index++) {
      v.fromBufferAttribute(pos, index).applyMatrix4(mesh.matrixWorld)
      if (v.y >= 0) continue
      let best = Infinity
      for (const body of map.water) {
        const { points, width } = body
        for (let i = 1; i < points.length; i++) {
          const [a, b] = points[i - 1],
            dx = points[i][0] - a,
            dz = points[i][1] - b
          const length = dx * dx + dz * dz || 1
          const x = v.x - a,
            z = v.z - b
          const u = T.MathUtils.clamp((x * dx + z * dz) / length, 0, 1)
          const dist = (x - u * dx) ** 2 + (z - u * dz) ** 2
          if (dist < best && dist < width * width) {
            best = dist
            data[index] = Math.sign(x * dz - z * dx)
          }
        }
      }
    }
  mesh.geometry.setAttribute('bank', new T.BufferAttribute(data, 1))
}

export function citySurfaces(state: Graphics, s: Signals) {
  const color = vertexColor().rgb,
    point = positionWorld.xz
  const coverage = smoothstep(0.48, 0.95, normalWorldGeometry.y).mul(s.snow)
  const snow = vec3(0.86, 0.91, 0.97)
  const noise = mx_noise_float(point.mul(0.47), 0.46, 0.51)
  const wet = s.rain.mul(smoothstep(0.32, 0.62, noise))
  const asphalt = mx_noise_float(point.mul(12.7), 0.19, 1).add(noise.mul(0.19).sub(0.08))
  const pavement = new T.MeshStandardNodeMaterial()
  pavement.colorNode = mix(
    color.mul(asphalt).mul(float(1).sub(s.rain.mul(0.48))),
    snow,
    coverage.mul(noise).mul(0.75),
  )
  pavement.roughnessNode = mix(float(0.92).sub(s.rain.mul(0.35)), float(0.105), wet)
  const grid = point.mul(2.15),
    cell = grid.floor()
  const seed = fract(cell.dot(vec2(41.2, 173.8)).sin().mul(379.34))
  const drop = fract(grid).sub(0.5),
    phase = fract(seed.add(s.clock.mul(1.94)))
  const rings = drop.length().mul(2.3).sub(phase)
  const ripple = rings
    .mul(31)
    .sin()
    .mul(float(1).sub(smoothstep(0.05, 0.2, rings.abs())))
    .mul(phase.oneMinus())
    .mul(wet)
  const waves = vec3(drop.x, 0, drop.y).mul(ripple).mul(0.58)
  pavement.normalNode = normalViewGeometry.add(cameraNormalMatrix.mul(waves)).normalize()

  const water = new T.MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0.31 })
  const drift = s.clock.mul(0.88)
  const current = point.x.mul(2.2).add(point.y.mul(1.1)).add(drift).sin().mul(0.04)
  const crossing = point.y.mul(3.5).sub(drift.mul(1.6)).add(noise.mul(3)).sin().mul(0.052)
  water.normalNode = normalViewGeometry
    .add(cameraNormalMatrix.mul(vec3(current, 0, crossing).add(waves)))
    .normalize()
  const angle = normalWorldGeometry.dot(cameraPosition.sub(positionWorld).normalize()).abs()
  const lake = uniform(new T.Vector4(0, 0, 1, 1))
  const r = point.sub(lake.xy).div(lake.zw).length()
  const edge = attribute('bank', 'float')
    .abs()
    .max(smoothstep(0.956, 1, r).mul(smoothstep(1.01, 1.04, r).oneMinus()))
  const tint = mix(
    color.mul(vec3(0.29, 0.55, 0.71)),
    color.mul(vec3(0.91, 1.34, 1.31)),
    angle.mul(0.35).add(edge.mul(0.65)),
  )
  const foam = smoothstep(0.904, 0.995, edge.add(noise.mul(0.086)).add(current))
    .mul(noise)
    .mul(0.7)
  water.colorNode = mix(tint, vec3(0.72, 0.86, 0.95), foam)

  const foliage = new T.MeshStandardNodeMaterial({ roughness: 0.91 })
  const bend = positionLocal.x
    .mul(0.9)
    .add(positionLocal.z.mul(0.33))
    .add(s.clock.mul(1.58))
    .sin()
    .mul(s.wind)
  foliage.positionNode = positionLocal.add(vec3(bend.mul(0.088), 0, bend.mul(0.046)))
  foliage.colorNode = mix(color.mul(s.leaves), snow, coverage.mul(0.9))
  const stone = new T.MeshStandardNodeMaterial({ roughness: 0.92 })
  stone.colorNode = mix(color, snow, coverage.mul(0.82))
  // Monument Circle's lamps are part of the landmark mesh, unlike the road kit.
  const circle = new T.MeshStandardNodeMaterial({ roughness: 0.86 })
  circle.colorNode = stone.colorNode
  const lanterns = smoothstep(47, 49, point.length())
    .mul(smoothstep(0.91, 0.98, color.r))
    .mul(smoothstep(0.3, 0.34, positionWorld.y.sub(6.5).abs()).oneMinus())
  circle.emissiveNode = vec3(3, 1.98, 0.98).mul(lanterns).mul(s.night)

  const windows = new T.MeshStandardNodeMaterial({ roughness: 0.22, metalness: 0.34 })
  const facade = vec2(point.dot(normalWorldGeometry.zx.mul(vec2(-1, 1))), positionWorld.y)
  const building = positionWorld.dot(normalWorldGeometry).mul(0.11).floor()
  const gridUV = facade.div(vec2(2.13, 3.12))
  const cells = gridUV.floor().add(building)
  const occupied = fract(cells.dot(vec2(17.279, 7.133)).sin().mul(1531.45))
  const glass = gridUV.fract().sub(0.5).abs()
  const mask = smoothstep(0.013, 0.046, float(0.46).sub(glass.x.max(glass.y)))
  const lit = smoothstep(occupied, occupied.add(0.087), s.lit).mul(mask)
  const warm = mix(vec3(0.71, 1, 1.29), vec3(1.62, 0.87, 0.36), fract(occupied.mul(54)))
  windows.emissiveNode = warm.mul(lit).mul(0.59)
  windows.colorNode = color.mul(mask.mul(0.52).add(0.32))
  const neon = new T.MeshStandardNodeMaterial({ vertexColors: true })
  const flicker = s.clock.mul(11).floor().mul(2.7).add(point.x.mul(0.06).floor()).sin()
  neon.emissiveNode = color
    .mul(s.night.mul(3.9).add(0.73))
    .mul(smoothstep(-1, -0.976, flicker).mul(0.49).add(0.51))
  const fixtures = new T.MeshStandardNodeMaterial({ vertexColors: true })
  fixtures.emissiveNode = color.mul(s.night.mul(5.1).add(0.06))

  const materials: Record<string, T.MeshStandardNodeMaterial> = {
    Ground: stone,
    Rooflines: stone,
    Buildings: stone,
    Streetscape: stone,
    Circle: circle,
    Foliage: foliage,
    Roads: pavement,
    Windows: windows,
    Neon: neon,
    Fixtures: fixtures,
    Water: water,
  }
  let source: MapData | undefined
  const pending = new Set<T.Mesh>()
  function shoreline(map: MapData) {
    source = map
    lake.value.fromArray(map.reservoir)
    for (const mesh of pending) bankCoordinates(mesh, map)
    pending.clear()
  }
  function prepare(root: T.Object3D) {
    root.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || obj.name.startsWith('COL_')) return
      const [name] = obj.name.split('_')
      if (name === 'Water') {
        bankCoordinates(obj, source)
        if (!source) pending.add(obj)
      }
      obj.receiveShadow = true
      obj.castShadow = ![
        'Ground',
        'Roads',
        'Water',
        'Windows',
        'PaintLines',
        'Fixtures',
        'Neon',
      ].includes(name)
      if (materials[name] && obj.geometry.hasAttribute('color')) obj.material = materials[name]
      if (!Array.isArray(obj.material)) obj.material.wireframe = state.wire
    })
  }
  return { prepare, shoreline }
}

export function streetlights(scene: T.Scene, s: Signals) {
  // Baked falloff on shallow quads projects distant lights in one transparent draw.
  const mask = uv().sub(0.5).length().mul(2).oneMinus().saturate().pow(2.1)
  const material = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  material.colorNode = vec3(1, 0.54, 0.24)
  material.opacityNode = mask.mul(s.night).mul(0.37)
  const pools = new T.InstancedMesh(new T.PlaneGeometry(15.4, 15.4).rotateX(-Math.PI / 2), material, 96)
  pools.frustumCulled = false
  pools.count = 0
  const real = Array.from({ length: 4 }, () => new T.PointLight(0xffce84, 0, 14, 2))
  scene.add(pools, ...real)
  const origin = new T.Vector3(Infinity, 0, 0),
    matrix = new T.Matrix4()
  let posts: number[][] = []
  function lamps(list: number[][]) {
    posts = list.slice()
    for (let i = 0; i < 28; i++) {
      const angle = (Math.PI * 2 * i) / 28,
        x = 46 * Math.cos(angle),
        z = 46 * Math.sin(angle)
      if (Math.abs(x) >= 10 && Math.abs(z) >= 8) posts.push([x * 1.08, z * 1.08])
    }
    origin.x = Infinity
  }
  function update(camera: T.PerspectiveCamera, state: Graphics) {
    const low = state.preset === 'Low'
    pools.visible = s.night.value > 0.02
    if (pools.visible && camera.position.distanceToSquared(origin) > 12) {
      origin.copy(camera.position)
      const dist = ([x, z]: number[]) => (x - origin.x) ** 2 + (z - origin.z) ** 2
      const near = posts.filter((p) => dist(p) < 300 ** 2).sort((a, b) => dist(a) - dist(b))
      pools.count = Math.min(near.length, low ? 40 : 96)
      for (let i = 0; i < pools.count; i++) {
        const [x, z] = near[i]
        pools.setMatrixAt(i, matrix.makeTranslation(x, 0.062, z))
        if (real[i]) real[i].position.set(x, 5.45, z)
      }
      pools.instanceMatrix.needsUpdate = true
    }
    real.forEach(
      (light, i) => (light.intensity = i < pools.count && i < (low ? 1 : 4) ? s.night.value * 54 : 0),
    )
  }
  return { lamps, update }
}
