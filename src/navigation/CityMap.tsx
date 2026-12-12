import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import { dist, type Point } from '../world/graph'
import { drawMap, mapBounds, mapPalette, type MapView } from './cartography'
import {
  destinationGroups,
  directory,
  markerAt,
  nearbyName,
  nearestShops,
  travel,
  type Marker,
} from './guide'
import { shopPath } from './symbols'
import './city-map.css'

type MapProps = { game: Game; settings: Settings; close: () => void }
type Bounds = ReturnType<typeof mapBounds>
type Size = { width: number; height: number }
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
const mile = 1609.344
const foot = mile / 5280
const kinds: Record<string, string> = {
  apparel: 'Apparel',
  diner: 'Diner',
  records: 'Records',
  market: 'Market',
  bank: 'Bank',
  atm: 'ATM',
}

function distance(m: number, imperial: boolean) {
  if (imperial) return m < mile / 10 ? Math.round(m / foot) + ' ft' : (m / mile).toFixed(1) + ' mi'
  return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km'
}

function ruler(scale: number, imperial: boolean) {
  const max = 112 / scale
  const unit = !imperial ? 1 : max < mile / 5 ? foot : mile
  const base = 10 ** Math.floor(Math.log10(max / unit)) * unit
  const length = base * (max >= base * 5 ? 5 : max >= base * 2 ? 2 : 1)
  return { label: distance(length, imperial), width: length * scale }
}

function fit(bounds: Bounds, size: Size): MapView {
  const { left, top, right, bottom } = bounds
  // Keep the route clear of the destination picker and zoom controls.
  const inset = size.width >= 850 ? 300 : 60
  const width = Math.max(100, size.width - inset - 90)
  const height = Math.max(100, size.height - 165)
  const scale = Math.min(0.65, width / (right - left), height / (bottom - top))
  return { x: (left + right) / 2 - (inset - 90) / (2 * scale), z: (top + bottom) / 2, scale }
}

const icons = {
  shop: shopPath,
  player: 'M12 2 22 22 12 17 2 22Z',
  route: 'M12 1 23 12 12 23 1 12Zm0 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  poi: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8',
  patrol: 'M3 5 12 2 21 5V12Q21 18 12 23 3 18 3 12Z',
  gold: 'M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z',
  ramp: 'M1 20 23 4 23 20Z',
  car: 'M2 5h20v14H2ZM6 9h12v6H6Z',
  center:
    'M12 1v5m0 12v5M1 12h5m12 0h5M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
}
const legend = [
  ['player', 'You', 'player'],
  ['route', 'GPS', 'route'],
  ['poi', 'Place', 'poi'],
  ['shop', 'Shop', 'shop'],
  ['patrol', 'Patrol', 'patrol'],
  ['gold', 'Collectible', 'gold'],
  ['ramp', 'Jump', 'gold'],
  ['car', 'Car', 'player'],
] as const
function Icon({ name, color }: { name: keyof typeof icons; color?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={icons[name]}
        fillRule="evenodd"
        fill={color ?? 'none'}
        stroke={color ? 'none' : 'currentColor'}
        strokeWidth="2"
      />
    </svg>
  )
}

export function CityMap({ game, settings, close }: MapProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const click = useRef<Point | null>(null)
  const bounds = useMemo(() => mapBounds(game.map), [game.map])
  const markers = directory(game.shops)
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  const overview = fit(bounds, size)
  const localScale = clamp(size.height / 2200, 0.2, 0.75)
  const [view, setView] = useState<MapView>(() => ({
    x: game.pose.x,
    z: game.pose.z,
    scale: localScale,
    selected: markers.find((p) => game.waypoint && dist(p, game.waypoint) < 0.1)?.id,
  }))
  const { scale } = view
  const selected = markers.find((p) => p.id === view.selected)
  const { pose, heat, waypoint, path, mission, destination } = game
  const options = useMemo(
    () => destinationGroups(markers, pose, selected),
    [markers, pose.x, pose.z, selected],
  )
  const closest = useMemo(() => nearestShops(markers, pose), [markers, pose.x, pose.z])
  const interact = game.input.connected
    ? 'X'
    : (settings.remap.KeyE || 'KeyE').replace(/^(Key|Digit|Arrow)/, '')
  const palette = mapPalette(settings)
  const bar = ruler(scale, settings.imperial)
  const routed = destination && path.length > 1 && dist(path[path.length - 1], destination) < 2
  const deferred = waypoint && (!destination || dist(waypoint, destination) > 1)
  const length = useMemo(
    () => path.reduce((sum, point, i) => (i ? sum + dist(path[i - 1], point) : 0), 0),
    [path, path.length, pose.x, pose.z, destination?.x, destination?.z],
  )
  const locked = Boolean(mission || heat.level)
  const [loaded, setLoaded] = useState(false)

  useLayoutEffect(() => {
    const el = canvas.current!
    const previous = document.activeElement
    el.focus({ preventScroll: true })
    const measure = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    measure.observe(el)
    document.fonts.ready.then(() => {
      if (el.isConnected) setLoaded(true)
    })
    return () => {
      measure.disconnect()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])

  // The HUD refreshes frequently. Redraw the county only for view changes and new GPS data.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => drawMap(canvas.current!, game, settings, view))
    return () => cancelAnimationFrame(frame)
  }, [
    view,
    size,
    loaded,
    game,
    markers,
    path,
    path.length,
    waypoint?.x,
    waypoint?.z,
    destination?.x,
    destination?.z,
    pose.x,
    pose.z,
    pose.yaw,
    heat.level,
    heat.searching,
    settings.colorblind,
    settings.imperial,
  ])

  function offset(e: MouseEvent): Point {
    const el = canvas.current!
    const rect = el.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * el.clientWidth,
      z: ((e.clientY - rect.top) / rect.height - 0.5) * el.clientHeight,
    }
  }
  const toWorld = (p: Point) => ({ x: view.x + p.x / scale, z: view.z + p.z / scale })
  // Project the previous pointer position into the world, then keep it under the new one.
  function transform(factor: number, from: Point = { x: 0, z: 0 }, to = from) {
    setView((old) => {
      const scale = clamp(old.scale * factor, overview.scale, 4)
      return {
        ...old,
        scale,
        x: clamp(old.x + from.x / old.scale - to.x / scale, bounds.left, bounds.right),
        z: clamp(old.z + from.z / old.scale - to.z / scale, bounds.top, bounds.bottom),
      }
    })
  }
  function move(e: PointerEvent) {
    const active = pointers.current
    const prev = active.get(e.pointerId)
    const next = offset(e)
    if (!prev) {
      if (e.pointerType !== 'mouse') return
      const place = markerAt(view, game.shops, toWorld(next))
      const el = canvas.current!
      const title = place?.name ?? ''
      if (title !== el.title) el.title = title
      return
    }
    if (click.current && dist(click.current, next) < 5) return
    click.current = null
    active.delete(e.pointerId)
    const other = active.values().next().value
    active.set(e.pointerId, next)
    if (other) {
      const center = (p: Point) => ({ x: (p.x + other.x) / 2, z: (p.z + other.z) / 2 })
      transform(dist(next, other) / Math.max(1, dist(prev, other)), center(prev), center(next))
    } else transform(1, prev, next)
  }
  function cancelPointer(e: PointerEvent) {
    if (pointers.current.delete(e.pointerId)) click.current = null
  }
  function setPin(pin: Point | Marker | null, center = false) {
    game.waypoint = pin && { x: pin.x, z: pin.z }
    const marker = pin && 'type' in pin ? pin : undefined
    if (center && marker) {
      const scale = marker.type === 'shop' ? 2.5 : localScale
      setView({ x: marker.x, z: marker.z, selected: marker.id, scale })
      canvas.current?.focus({ preventScroll: true })
    } else setView((old) => ({ ...old, selected: marker?.id }))
  }
  function pinAt(p: Point) {
    if (p.x < bounds.left || p.x > bounds.right || p.z < bounds.top || p.z > bounds.bottom) return
    setPin(markerAt(view, game.shops, p) ?? p)
  }
  function recenter() {
    setView({ x: pose.x, z: pose.z, scale: localScale, selected: view.selected })
  }
  function fitRoute() {
    if (!destination) return
    const b = { left: pose.x, right: pose.x, top: pose.z, bottom: pose.z }
    for (const p of routed ? path : [destination]) {
      b.left = Math.min(b.left, p.x)
      b.right = Math.max(b.right, p.x)
      b.top = Math.min(b.top, p.z)
      b.bottom = Math.max(b.bottom, p.z)
    }
    setView({ ...fit(b, size), selected: view.selected })
  }

  return (
    <section
      class="cc-map"
      role="dialog"
      aria-modal="true"
      aria-label="City map"
      onKeyDown={(e) => {
        // The game input handler suppresses Tab and Space by default.
        if (e.key === 'Tab') {
          e.stopPropagation()
          const items = e.currentTarget.querySelectorAll<HTMLElement>(
            'canvas,button:enabled,select,a,summary',
          )
          const next = e.shiftKey ? -1 : 1
          const index = Array.from(items).indexOf(document.activeElement as HTMLElement)
          e.preventDefault()
          items[(index + next + items.length) % items.length]?.focus()
        } else if (e.code === 'Space' || e.key === 'Enter') e.stopPropagation()
      }}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Map. Arrow keys pan. Plus and minus zoom. Enter places a waypoint at the center. Home centers on you."
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return
          switch (e.key) {
            case 'ArrowLeft':
              transform(1, { x: -90, z: 0 })
              break
            case 'ArrowRight':
              transform(1, { x: 90, z: 0 })
              break
            case 'ArrowUp':
              transform(1, { x: 0, z: -90 })
              break
            case 'ArrowDown':
              transform(1, { x: 0, z: 90 })
              break
            case '+':
            case '=':
              transform(1.5)
              break
            case '-':
              transform(1 / 1.5)
              break
            case 'Home':
              recenter()
              break
            case 'Enter':
              pinAt({ x: view.x, z: view.z })
              break
            case 'Delete':
              setPin(null)
              break
            default:
              return
          }
          e.preventDefault()
          e.stopPropagation()
        }}
        onWheel={(e) => {
          e.preventDefault()
          const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.height : 1)
          transform(Math.exp(-clamp(pixels, -300, 300) * 0.0025), offset(e))
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || pointers.current.size >= 2) return
          e.currentTarget.focus({ preventScroll: true })
          e.currentTarget.setPointerCapture(e.pointerId)
          const p = offset(e)
          click.current = pointers.current.size ? null : p
          pointers.current.set(e.pointerId, p)
        }}
        onPointerMove={move}
        onPointerUp={(e) => {
          if (!pointers.current.delete(e.pointerId) || !click.current) return
          const p = offset(e)
          if (dist(p, click.current) < 5) pinAt(toWorld(p))
          click.current = null
        }}
        onPointerCancel={cancelPointer}
        onLostPointerCapture={cancelPointer}
      />
      <div class="cc-map-sight" aria-hidden="true" />
      <div class="cc-map-plan">
        <div class="cc-map-heading">
          <span class="cc-map-checks" />
          <div>
            <span class="cc-map-label">Indianapolis, IN</span>
            <h2>City map</h2>
          </div>
        </div>
        <select
          aria-label="Find a destination"
          value={selected?.id ?? ''}
          onChange={(e) => {
            const marker = markers.find((m) => m.id === e.currentTarget.value)
            if (marker) setPin(marker, true)
          }}
        >
          <option value="" disabled>
            Choose a destination
          </option>
          {options.map(
            ({ label, items }) =>
              items.length > 0 && (
                <optgroup key={label} label={label}>
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.type === 'shop' && ' · ' + distance(dist(pose, p), settings.imperial)}
                    </option>
                  ))}
                </optgroup>
              ),
          )}
        </select>
        <div class="cc-map-status" role="status">
          {destination ? (
            <>
              <span class="cc-map-label" style={{ color: palette.route }}>
                {routed ? (game.driving ? 'GPS route' : 'Walking route') : 'Direct distance'} ·{' '}
                {distance(routed ? length : dist(pose, destination), settings.imperial)}
              </span>
              <span>
                {mission && (!waypoint || deferred)
                  ? mission.job.name
                  : selected
                    ? selected.name
                    : 'Custom waypoint'}
              </span>
            </>
          ) : (
            <span>Near {nearbyName(pose)}</span>
          )}
          {selected?.type === 'shop' && !deferred && !locked && (
            <span class="cc-map-note">
              Approach on foot · <kbd>{interact}</kbd> to{' '}
              {kinds[selected.kind] === 'ATM' ? 'use' : 'enter'}
            </span>
          )}
          {deferred && <span class="cc-map-note">Pin saved · Job takes priority</span>}
          {heat.level > 0 && (
            <span style={{ color: palette.patrol }}>
              Heat {heat.level} · {heat.searching ? 'Searching' : 'In pursuit'}
            </span>
          )}
        </div>
        {(destination || waypoint) && (
          <div class="cc-map-actions">
            {destination && <button onClick={fitRoute}>Show route</button>}
            {waypoint && <button onClick={() => setPin(null)}>Clear pin</button>}
          </div>
        )}
        {selected &&
          (locked ? (
            <span class="cc-map-note">
              {mission ? 'Fast travel locked during jobs' : 'Lose heat to fast travel'}
            </span>
          ) : (
            <button
              class="cc-map-travel"
              onClick={() => {
                if (travel(game, selected)) close()
              }}
            >
              Fast travel
            </button>
          ))}
        {closest.length > 0 && (
          <div class="cc-map-shops" role="group" aria-label="Nearest shops">
            <span class="cc-map-label" style={{ color: palette.shop }}>
              <Icon name="shop" color={palette.shop} /> Nearest shops
            </span>
            {closest.map((shop) => (
              <button
                key={shop.id}
                aria-pressed={selected?.id === shop.id}
                title={shop.name + ' · ' + distance(dist(pose, shop), settings.imperial)}
                onClick={() => setPin(shop, true)}
              >
                {kinds[shop.kind] ?? shop.name}
              </button>
            ))}
          </div>
        )}
        <span class="cc-map-help">Click to pin · Drag to pan · Scroll to zoom</span>
      </div>

      <button class="cc-map-close" onClick={close}>
        Close <kbd>Esc</kbd>
      </button>
      <div class="cc-map-tools">
        <div class="cc-map-north">
          N<Icon name="player" color="currentColor" />
        </div>
        <button title="Zoom in (+)" aria-label="Zoom in" onClick={() => transform(1.6)}>
          <Icon name="plus" />
        </button>
        <button title="Zoom out (-)" aria-label="Zoom out" onClick={() => transform(1 / 1.6)}>
          <Icon name="minus" />
        </button>
        <button
          title="Show county"
          aria-label="Show county"
          onClick={() => setView({ ...overview, selected: view.selected })}
        >
          <Icon name="fit" />
        </button>
        <button title="Center on player (Home)" aria-label="Center on player" onClick={recenter}>
          <Icon name="center" />
        </button>
      </div>
      <div class="cc-map-key">
        {legend.map(
          ([name, label, color]) =>
            (name !== 'car' || !game.driving) && (
              <span key={name}>
                <Icon name={name} color={palette[color]} />
                {label}
              </span>
            ),
        )}
      </div>
      <div class="cc-map-credit">
        <span style={{ width: bar.width }}>{bar.label}</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors (ODbL)
        </a>
      </div>
    </section>
  )
}
