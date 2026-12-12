import R from '@dimforge/rapier3d-compat'
import { Group } from 'three/webgpu'
import { assets } from './world/assets'
import { District } from './world/district'
import { Stream } from './world/stream'
import { STEP, models, type Model } from './physics/car'
import { Input } from './core/input'
import {
  defaults,
  loadSlot,
  storeSlot,
  loadSettings,
  saveSettings,
  newSave,
  eraseSlot,
  slots,
  type Slot,
  type Snapshot,
} from './core/save'
import { mixPose, route, circle } from './gameplay/drive'
import { Game } from './gameplay/game'
import { createView, presets, type Preset } from './render/view'
import { Actors } from './render/actors'
import { Markers } from './render/markers'
import { Cinema } from './cinema'
import { Voices } from './voices'
import { Soundtrack, stations } from './audio/sound'
import { Navigation } from './navigation'
import { isShot, views, type Shot } from './debug/bookmarks'
import { Overlays } from './debug/overlays'
import { Benchmark, sample } from './debug/metrics'
import { show, type Menu } from './ui/hud'
import { district } from './gameplay/locations'

async function boot() {
  const query = new URLSearchParams(location.search),
    selected = query.get('shot') || ''
  const bench = query.get('bench') === 'downtown_drive'
  let inTitle = !bench && !selected && !query.has('play') && !query.has('backend')
  let shot: Shot = inTitle ? 'title' : isShot(selected) ? selected : 'drive',
    menu: Menu = inTitle ? 'title' : null
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!,
    root = new Group()
  const [data, view, settings] = await Promise.all([
    assets(),
    createView(canvas, root, query),
    loadSettings().catch(defaults),
    R.init(),
  ])
  const { state: v, scene } = view
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  const city = new District(scene, world, data)
  view.prepare(data.city)
  view.lamps(data.map.lamps, data.map)
  const stream = new Stream(scene, data.manifest, view.prepare, world, data.map)
  const input = new Input(canvas, action)
  const game = new Game(data, world, input)
  const { pop, car, walker, events } = game
  const actors = new Actors(view, root, data, game)
  const markers = new Markers(view, data, game)
  const cinema = new Cinema(view, data, game)
  const overlays = new Overlays(scene, game)
  const sound = new Soundtrack(events),
    voices = new Voices()
  const navigation = new Navigation(game)
  sound.attach(view.camera)
  view.hooks.camera = () => {
    if (cinema.active) cinema.camera()
  }
  const unlock = () => {
    sound.unlock()
    voices.unlock()
  }
  window.addEventListener('pointerdown', unlock, { once: true })
  window.addEventListener('keydown', unlock, { once: true, capture: true })
  const benchmark = new Benchmark()
  const saves: Partial<Record<Slot, Snapshot | null>> = {}
  await Promise.all(
    slots.map(async (id) => {
      saves[id] = await loadSlot(id).catch(() => null)
    }),
  )
  const api = {
    ready: false,
    backend: v.backend,
    stats: sample(view, 16, 0),
    pose: car.pose,
    speed: 0,
    shot,
    frames: 0,
    loadedMs: 0,
    routeError: 0,
    distance: 0,
    benchmark: null as ReturnType<Benchmark['result']> | null,
    props: city.props.length,
    buildings: data.map.buildings.length,
    roads: data.map.roads.length,
    menu,
    driving: true,
    model: 'coupe',
    heat: 0,
    mission: '',
    step: 0,
    cars: 0,
    pedestrians: 0,
    chunks: 0,
    caption: '',
  }
  Object.assign(window, { circleCity: api })
  let snap = true,
    carry = 0,
    last = 0,
    redraw = 0,
    frames = 0,
    active = 0,
    smooth = 16.67
  let hint = true,
    road = '',
    clock = 0,
    routeError = 0,
    distance = 0,
    epoch = -1
  let message = '',
    messageUntil = 0,
    dialogue = '',
    dialogueUntil = 0,
    lastVoice = ''
  let previous: Menu = null
  const bar = document.createElement('div')
  bar.style.cssText =
    'position:fixed;inset:0;pointer-events:none;box-shadow:inset 0 10vh #06090e,inset 0 -10vh #06090e;z-index:200;display:none;color:white;text-align:center;font:600 20px Barlow,sans-serif'
  const caption = document.createElement('div'),
    skip = document.createElement('div')
  caption.style.cssText =
    'position:absolute;bottom:3.6vh;left:14%;right:14%;font-size:clamp(14px,1.48vw,27px)'
  skip.style.cssText =
    'position:absolute;bottom:3.6vh;right:3%;font-size:14px;letter-spacing:.05em;color:#ffe2be'
  skip.textContent = 'Enter   /   Skip'
  bar.append(caption, skip)
  document.body.append(bar)
  const ui = document.getElementById('ui')!
  function notify(s: string) {
    message = s
    messageUntil = performance.now() + 2750
    redraw = 0
  }
  events.on('message', notify)
  events.on('dialogue', (s) => {
    dialogue = s
    dialogueUntil = performance.now() + 4000
    redraw = 0
  })
  events.on('autosave', () => {
    if (!bench && !inTitle && !selected) void save('auto')
  })
  async function save(id: Slot) {
    const save = structuredClone(game.snapshot(v.hour, v.weather, v.season))
    try {
      await storeSlot(id, save)
      saves[id] = save
      if (id !== 'auto') notify('Game saved')
    } catch {
      notify('Browser storage unavailable')
    }
  }
  function prefs(persist = true) {
    Object.assign(input, {
      gamepad: settings.gamepad,
      remap: settings.remap,
      sensitivity: settings.sensitivity,
      invert: settings.invert,
    })
    if (Object.hasOwn(presets, settings.preset) && v.preset !== settings.preset)
      view.quality(settings.preset as Preset)
    v.reduceMotion = settings.reduceMotion
    v.fov = settings.fov
    v.dynamic = settings.auto
    v.filter = settings.filter
    v.particles = settings.particles
    if (!v.dynamic && v.scale !== settings.scale) {
      v.scale = settings.scale
      view.resize()
    }
    for (const [k, on] of Object.entries(settings.effectsEnabled))
      if (v.effects[k] !== on) view.setEffect(k, on)
    game.density(v.preset, settings)
    if (persist) void saveSettings(settings).catch(() => notify('Could not save preferences'))
  }
  if (
    query.has('preset') ||
    (!query.has('preset') && v.backend === 'WebGL2' && settings.preset === 'High')
  ) {
    settings.preset = v.preset
    settings.scale = v.scale
    settings.auto = v.dynamic
  }
  prefs(false)
  function panel(next: Menu) {
    if (menu === 'photo' && next !== 'photo') {
      view.photo(false)
      snap = true
    }
    if (next === 'photo') view.photo(true)
    if (next && next !== menu) previous = menu
    menu = next
    input.clear()
    if (!game.driving) input.orbit = walker.heading
    if (menu) {
      voices.stop()
      lastVoice = ''
    }
    redraw = 0
    carry = 0
  }
  function jump(key: Shot) {
    shot = key
    inTitle = key === 'title'
    panel(inTitle ? 'title' : null)
    game.abandon()
    game.configure(key === 'oval_golden' ? 'racer' : 'coupe')
    game.reset(bench ? circle : views[key].pose)
    game.waypoint = null
    game.path = []
    view.bookmark(key)
    if (inTitle) {
      v.hour = 16.3
      v.weather = 'clear'
    }
    city.reset()
    hint = false
    snap = true
  }
  function start(save: Snapshot, story = false) {
    inTitle = false
    shot = 'drive'
    panel(null)
    game.load(save)
    city.reset()
    hint = save.progress.tutorial
    message = ''
    dialogue = ''
    v.hour = save.hour
    v.season = save.season
    v.weather = save.weather
    if (story) game.startJob(game.jobs[0])
    snap = true
  }
  function closePanel() {
    if (menu === 'title') return
    if (menu === 'failed') {
      game.abandon()
      panel(null)
      return
    }
    if (inTitle) {
      panel('title')
      return
    }
    if (!menu) panel('pause')
    else if (['credits', 'saves', 'stats', 'settings'].includes(menu)) panel('pause')
    else if (previous === 'pause' && ['map', 'jobs', 'photo'].includes(menu)) panel('pause')
    else panel(null)
  }
  async function command(key: string) {
    redraw = 0
    const [op, arg] = key.split(':')
    if (key === 'bound' || key === 'apply') {
      prefs()
      return
    }
    if (op === 'bind') {
      input.binding = arg
      return
    }
    if (op === 'preset' && Object.hasOwn(presets, arg)) {
      view.quality(arg as Preset)
      Object.assign(settings, { preset: arg, scale: v.scale, auto: v.dynamic, effectsEnabled: {} })
      prefs()
      return
    }
    if (op === 'effect') {
      settings.effectsEnabled[arg] = !v.effects[arg]
      prefs()
      return
    }
    if (key === 'Escape') {
      closePanel()
      return
    }
    if (key === 'F3') {
      if (menu === 'debug') panel(inTitle ? 'title' : null)
      else panel('debug')
      return
    }
    if (key === 'title') {
      jump('title')
      return
    }
    if (key === 'resume') {
      panel(null)
      return
    }
    if (key === 'new' || key === 'free') {
      start(newSave(), key === 'new')
      return
    }
    if (key === 'continue') {
      const latest = Object.values(saves).sort((a, b) => (b?.time ?? -1) - (a?.time ?? -1))[0]
      if (latest) start(latest)
      return
    }
    if (['save', 'load', 'delete'].includes(op) && slots.includes(arg as Slot)) {
      const id = arg as Slot
      if (op === 'save') await save(id)
      else if (op === 'load') {
        const data = saves[id]
        if (data) {
          start(data)
          notify('Game loaded')
        }
      } else {
        await eraseSlot(id)
        saves[id] = null
        notify('Slot cleared')
      }
      return
    }
    if (
      [
        'pause',
        'settings',
        'saves',
        'stats',
        'credits',
        'jobs',
        'map',
        'garage',
        'photo',
        'debug',
      ].includes(key)
    ) {
      panel(key as Menu)
      return
    }
    if (!inTitle && ['KeyP', 'KeyM', 'KeyJ'].includes(key)) {
      const target = key === 'KeyP' ? 'photo' : key === 'KeyM' ? 'map' : 'jobs'
      if (menu === target) panel(null)
      else if (menu === null || menu === 'pause') panel(target)
      return
    }
    if (key === 'capture') {
      await view.capture()
      notify('Photo captured')
      return
    }
    if (key === 'wire') {
      view.toggleWire()
      return
    }
    if (key === 'tone') {
      view.toggleTone()
      return
    }
    if (['chunks', 'lanes', 'colliders'].includes(key)) {
      overlays.toggle(key)
      return
    }
    if (op === 'heat') {
      game.heat.set(Number(arg), game.pose)
      return
    }
    if (op === 'spawn' || op === 'ride') {
      if (models.includes(arg as Model)) {
        game.ride(arg as Model, op === 'spawn')
        inTitle = false
        shot = 'drive'
        panel(null)
      }
      return
    }
    if (op === 'upgrade') {
      game.upgrade(arg)
      return
    }
    if (op === 'paint' || op === 'rims') {
      game.upgrade(op, arg)
      return
    }
    if (op === 'store') {
      game.store()
      return
    }
    if (op === 'job') {
      const j = game.jobs.find((j) => j.id === arg)
      if (j && game.unlocked(j)) {
        game.startJob(j)
        panel(null)
      }
      return
    }
    if (key === 'retry') {
      game.retry()
      panel(null)
      return
    }
    if (key === 'abort') {
      game.abandon()
      panel(null)
      return
    }
    if (menu && (key !== 'KeyR' || menu !== 'pause')) return
    if (key === 'KeyR' || key === 'KeyF') {
      inTitle = false
      shot = 'drive'
      if (menu) panel(null)
    }
    if (key === 'KeyT' && game.driving) {
      const next = (game.progress.radio + 1) % 6
      notify(next ? stations[next - 1].name : 'Radio off')
    }
    if (game.command(key) === 'garage') panel('garage')
  }
  function action(key: string) {
    void command(key).catch((e) => {
      console.warn(e)
      notify('Action unavailable')
    })
  }
  pop.empty = bench || !!selected
  jump(shot)
  if (!inTitle && !selected && !bench) {
    hint = true
    game.progress.tutorial = true
  }
  document.addEventListener('visibilitychange', () => {
    last = 0
    input.clear()
    if (document.hidden && !bench && !selected && !menu) panel('pause')
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    notify('Graphics interrupted')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  function speech(paused: boolean) {
    const active = cinema.active && !menu
    ui.style.visibility = active ? 'hidden' : ''
    bar.style.display = active ? 'block' : 'none'
    const line = active ? cinema.line : !paused && game.driving ? game.universe.line : null
    const id = line?.id ?? ''
    if (lastVoice !== id) {
      voices.stop()
      if (line)
        voices.play(id, settings.master * (active ? 1 : settings.radio), active ? cinema.lineElapsed : 0)
      lastVoice = id
    }
    if (active)
      caption.textContent =
        settings.subtitles && line ? line.speaker.toUpperCase() + '   /   ' + line.text : ''
    const text = line ? line.speaker.toUpperCase() + '   /   ' + line.text : ''
    return text || (performance.now() < dialogueUntil ? dialogue : '')
  }
  await view.renderer.setAnimationLoop((time) => {
    const before = performance.now(),
      ms = last ? Math.max(0.01, time - last) : 16.67
    last = time
    const dt = Math.min(0.1, ms / 1000)
    const control = input.read(dt)
    if (!menu && frames > 90) view.adapt(ms)
    const paused = !!menu
    if (!paused) {
      if (control.throttle || control.steer || control.brake) {
        shot = 'drive'
        hint = false
        game.progress.tutorial = false
      }
      carry += dt
      while (carry >= STEP) {
        game.tick(bench ? route(car.pose, car.speed) : control, v.hour, v.weather)
        if (bench) {
          routeError = Math.max(routeError, Math.abs(Math.hypot(car.pose.x, car.pose.z) - 59))
          distance += Math.abs(car.speed) * STEP
        }
        carry -= STEP
        if (game.failed) {
          panel('failed')
          break
        }
      }
      if (!cinema.active) view.advance(dt)
    }
    if (epoch !== game.epoch) {
      epoch = game.epoch
      snap = true
      clock = 0
    }
    const alpha = paused ? 1 : carry / STEP,
      sim = paused ? 0 : dt
    const pose = game.driving
      ? mixPose(car.previous, car.pose, alpha)
      : mixPose(walker.previous, walker.pose, alpha)
    const p = game.driving ? pose : { ...pose, yaw: walker.heading }
    v.onFoot = !game.driving
    v.pitch = input.pitch
    v.aiming = game.aiming
    v.height = game.driving ? car.elevation : walker.y
    stream.update(pose, settings.distance, settings.foliage)
    city.sync()
    cinema.update(sim)
    actors.sync(alpha, cinema.active ? 0 : sim)
    actors.setCinematic(cinema.active)
    markers.sync(cinema.active ? 0 : sim)
    if (frames % 18 === 0) overlays.refresh()
    view.draw(p, car, shot, game.driving ? input.orbit : 0, dt, snap)
    sound.tick(car, !game.driving, game.progress.radio, pop.siren, v.weather, paused, settings, true)
    const spoken = speech(paused)
    snap = false
    smooth += (ms - smooth) * 0.08
    frames++
    const stats = sample(view, smooth, performance.now() - before)
    if (!api.ready && frames >= 5) {
      api.loadedMs = performance.now()
      api.ready = true
    }
    Object.assign(api, {
      frames,
      stats,
      pose,
      speed: car.speed,
      shot,
      routeError,
      distance,
      menu,
      driving: game.driving,
      model: car.model,
      heat: game.heat.level,
      mission: game.mission?.job.id || '',
      step: game.mission?.index || 0,
      cars: pop.cars.rows.size,
      pedestrians: pop.people.rows.size,
      chunks: stream.chunks.size,
      caption: spoken,
    })
    if (bench && !api.benchmark) {
      active += ms
      if (active >= 2000) benchmark.add(ms, stats, v.scale)
      if (benchmark.elapsed >= 30000) api.benchmark = benchmark.result()
    }
    if (time >= redraw) {
      if (time >= clock) {
        road = game.net.closest(pose).edge.road.name || district(pose)
        clock = time + 320
      }
      show({
        menu,
        view,
        game,
        input,
        settings,
        slots: saves,
        stats,
        road,
        hint: hint && !bench && !selected && game.progress.stats.playSeconds < 16,
        message: time < messageUntil ? message : '',
        dialogue: spoken,
        action,
        jump,
        mapFile: data.manifest.map.file,
        inTitle,
      })
      if (!inTitle) navigation.update(document.querySelector<HTMLCanvasElement>('#radar'), settings)
      redraw = time + (menu === 'title' ? 200 : 50)
    }
  })
}
boot().catch((error) => {
  console.error(error)
  const loading = document.querySelector('#loading') ?? document.querySelector('#ui')
  if (loading) loading.textContent = 'Could not start Circle City. ' + error.message
})
