import R from '@dimforge/rapier3d-compat'
import { assets } from './world/assets'
import { District } from './world/district'
import { Car, STEP } from './physics/car'
import { Input } from './core/input'
import { loadPose, storePose } from './core/save'
import { mixPose, route, circle, start, type Pose } from './gameplay/drive'
import { createView } from './render/view'
import { isShot, views, type Shot } from './debug/bookmarks'
import { Benchmark, sample } from './debug/metrics'
import { show, type Menu } from './ui/hud'
import { cartography, nearest } from './ui/map'

async function boot() {
  const query = new URLSearchParams(location.search)
  const selected = query.get('shot') || ''
  let shot: Shot = isShot(selected) ? selected : 'drive'
  const bench = query.get('bench') === 'downtown_drive'
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const [models] = await Promise.all([assets(), R.init()])
  const view = await createView(canvas, models.car, query)
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  const city = new District(view.scene, world, models)
  const car = new Car(world, models.manifest.coupe.colliders[0])
  const radar = cartography(models.map)
  const benchmark = new Benchmark()
  let menu: Menu = null,
    snap = true,
    carry = 0,
    last = 0,
    redraw = 0,
    frames = 0,
    active = 0
  let message = '',
    messageUntil = 0,
    hint = true,
    routeError = 0,
    distance = 0
  let smooth = 16.67,
    road = 'Mile Square',
    clock = 0
  const api = {
    ready: false,
    backend: view.state.backend,
    stats: sample(view, 16, 0),
    pose: car.pose,
    speed: 0,
    shot,
    frames,
    loadedMs: 0,
    routeError,
    distance,
    benchmark: null as ReturnType<Benchmark['result']> | null,
    props: city.props.length,
    buildings: models.map.buildings.length,
    roads: models.map.roads.length,
  }
  Object.assign(window, { circleCity: api })
  function notify(text: string) {
    message = text
    messageUntil = performance.now() + 2200
    redraw = 0
  }
  function place(pose: Pose) {
    car.reset(pose)
    city.reset()
    input.clear()
    carry = 0
    snap = true
    redraw = 0
    menu = null
  }
  function jump(key: Shot) {
    shot = key
    place(views[shot].pose)
    hint = false
  }
  async function command(key: string) {
    redraw = 0
    if (key === 'F3') menu = menu === 'debug' ? null : 'debug'
    if (key === 'Escape') menu = menu === 'credits' ? 'pause' : menu ? null : 'pause'
    if (key === 'credits') menu = 'credits'
    if (key === 'KeyR') {
      shot = 'drive'
      place(start)
    }
    if (key === 'save' || key === 'load') {
      try {
        if (key === 'save') {
          await storePose(car.pose)
          notify('Position saved')
        } else {
          const pose = await loadPose()
          if (pose) {
            shot = 'drive'
            place(pose)
            notify('Position loaded')
          } else notify('No saved position')
        }
      } catch {
        notify('Browser storage unavailable')
      }
    }
    if (menu) input.clear()
  }
  const input = new Input(canvas, command)
  place(bench ? circle : views[shot].pose)
  window.addEventListener('blur', () => {
    if (!bench && !selected && !menu && document.visibilityState === 'hidden') menu = 'pause'
  })
  document.addEventListener('visibilitychange', () => {
    last = 0
    input.clear()
    if (document.hidden && !bench && !selected) menu = 'pause'
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    notify('Graphics interrupted')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  await view.renderer.setAnimationLoop((time) => {
    const before = performance.now()
    const ms = last ? Math.max(0.01, time - last) : 16.67
    last = time
    const dt = Math.min(0.1, ms / 1000)
    const drive = input.read(dt)
    if (!menu && frames > 90) view.adapt(ms)
    const paused = menu === 'pause' || menu === 'credits'
    const frozen = paused || menu === 'debug'
    if (!frozen) {
      if (drive.throttle || drive.steer || drive.brake) {
        shot = 'drive'
        hint = false
      }
      carry += dt
      while (carry >= STEP) {
        car.step(bench ? route(car.pose, car.speed) : drive)
        if (bench) {
          routeError = Math.max(routeError, Math.abs(Math.hypot(car.pose.x, car.pose.z) - 59))
          distance += car.speed * STEP
        }
        if (Math.max(Math.abs(car.pose.x), Math.abs(car.pose.z)) > 965) {
          place(start)
          notify('Back in Mile Square')
          break
        }
        carry -= STEP
      }
    }
    const pose = mixPose(car.previous, car.pose, carry / STEP)
    city.sync()
    view.draw(pose, car, shot, input.orbit, dt, snap)
    snap = false
    smooth += (ms - smooth) * 0.08
    frames++
    const stats = sample(view, smooth, performance.now() - before)
    if (!api.ready && frames >= 5) {
      api.loadedMs = performance.now()
      api.ready = true
    }
    Object.assign(api, { frames, stats, pose, speed: car.speed, shot, routeError, distance })
    if (bench && !api.benchmark) {
      active += ms
      if (active >= 2000) benchmark.add(ms, stats, view.state.scale)
      if (benchmark.elapsed >= 30000) api.benchmark = benchmark.result()
    }
    if (time >= redraw) {
      if (time >= clock || redraw === 0) {
        road = nearest(models.map, pose)
        clock = time + 300
      }
      show({
        menu,
        view,
        stats,
        speed: car.speed,
        road,
        hint: hint && !bench && !selected && time < 14000,
        pad: input.connected,
        message: time < messageUntil ? message : '',
        action: command,
        jump,
        mapFile: models.manifest.map.file,
      })
      radar(document.querySelector<HTMLCanvasElement>('#radar')!, pose)
      redraw = time + 50
    }
  })
}
boot().catch((error) => {
  console.error(error)
  document.querySelector('#loading')!.textContent = 'Could not start Circle City. ' + error.message
})
