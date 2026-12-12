import { render } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { CityMap } from '../navigation/CityMap'
import { base } from '../world/assets'
import type { HUD } from './contract'
import { Frame } from './panels/Frame'
import { Gameplay } from './panels/Gameplay'
import { Pause } from './panels/Pause'
import { SettingsPanels } from './panels/Settings'
import { Title } from './panels/Title'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow/latin-600.css'
import './hud.css'

export type { HUD, Menu } from './contract'

function Credits({ h }: { h: HUD }) {
  return (
    <Frame h={h} title="Credits" eyebrow="Circle City">
      <div class="cc-credits">
        <section>
          <h3 class="cc-headline">Indianapolis</h3>
          <p>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap contributors (ODbL)
            </a>
          </p>
          <p>
            <a href={base + h.mapFile} download>
              Download map data
            </a>
            {' · '}
            <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">
              Open Database License 1.0
            </a>
          </p>
          <p>
            Microsoft Global ML Building Footprints ·{' '}
            <a href={base + '../metro/CDLA-Permissive-2.0.txt'} target="_blank" rel="noreferrer">
              CDLA Permissive 2.0
            </a>
          </p>
        </section>
        <section>
          <h3 class="cc-headline">Art &amp; sound</h3>
          <p>
            Original vehicles, characters and scenery built in Blender. Engines and music synthesized
            with Web Audio. Original dialogue voiced with Kokoro-82M.
          </p>
          <p>
            <a href="/barlow-OFL.txt" target="_blank" rel="noreferrer">
              Barlow
            </a>{' '}
            and{' '}
            <a href="/barlow-condensed-OFL.txt" target="_blank" rel="noreferrer">
              Barlow Condensed
            </a>
            {' · Jeremy Tribby · SIL OFL 1.1'}
          </p>
        </section>
        <section>
          <h3 class="cc-headline">Under the hood</h3>
          <p>Three.js · Rapier · Meshoptimizer · Preact · idb-keyval</p>
          <a href="/THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer">
            Third-party notices
          </a>
        </section>
      </div>
    </Frame>
  )
}

function Panel({ h }: { h: HUD }) {
  switch (h.menu) {
    case 'title':
      return <Title h={h} />
    case 'credits':
      return <Credits h={h} />
    case 'map':
      return <CityMap game={h.game} settings={h.settings} close={() => h.action('Escape')} />
    case 'settings':
    case 'photo':
    case 'debug':
      return <SettingsPanels h={h} />
    case null:
      return <Gameplay h={h} />
    default:
      return <Pause h={h} />
  }
}

function controls(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, [tabindex="0"]',
    ),
  ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[inert]'))
}

// Prefer the next row in the same column for the pause and garage grids.
function verticalNeighbor(items: HTMLElement[], current: number, delta: number) {
  const from = items[current].getBoundingClientRect()
  let best: HTMLElement | undefined
  let score = Infinity
  for (const item of items) {
    const box = item.getBoundingClientRect()
    const gap = delta > 0 ? box.top - from.bottom : from.top - box.bottom
    if (gap < -1) continue
    const distance = gap + Math.abs(box.left + box.right - from.left - from.right) / 2
    if (distance < score) {
      score = distance
      best = item
    }
  }
  return best
}

function Overlay({ h }: { h: HUD }) {
  const root = useRef<HTMLDivElement>(null)
  const { input, menu } = h
  useLayoutEffect(() => {
    document.getElementById('loading')?.remove()
  }, [])

  useLayoutEffect(() => {
    const host = root.current
    if (!host || !menu || menu === 'map') return
    const initial = controls(host)
    const start =
      initial.find((el) => el.hasAttribute('data-autofocus')) ??
      initial.find((el) => !el.classList.contains('cc-frame-back')) ??
      initial[0]
    start?.focus({ preventScroll: true })

    // Intercept menu navigation before the window-level driving bindings consume it.
    const navigate = (e: KeyboardEvent) => {
      if (e.defaultPrevented || input.binding || e.altKey || e.ctrlKey || e.metaKey) return
      const target = document.activeElement
      const { key } = e
      if (key !== 'Tab' && target?.matches('input, select, textarea, [contenteditable]')) return
      if (key === 'Enter' || key === ' ') {
        e.stopPropagation()
        if (e.repeat) e.preventDefault()
        else if (!host.contains(target)) {
          e.preventDefault()
          start?.focus()
          if (menu === 'title') start?.click()
        }
        return
      }
      const back = key === 'ArrowUp' || key === 'ArrowLeft' || (menu === 'title' && e.code === 'KeyW')
      const next = key === 'ArrowDown' || key === 'ArrowRight' || (menu === 'title' && e.code === 'KeyS')
      if (!back && !next && key !== 'Tab' && key !== 'Home' && key !== 'End') return
      const items = controls(host)
      if (!items.length) return
      e.preventDefault()
      e.stopPropagation()
      const current = items.findIndex((el) => el === target)
      const delta = back || (key === 'Tab' && e.shiftKey) ? -1 : 1
      if (key === 'Home') items[0].focus()
      else if (key === 'End') items.at(-1)?.focus()
      else if (current < 0) items[Math.max(0, items.indexOf(start))].focus()
      else if (menu !== 'title' && (key === 'ArrowUp' || key === 'ArrowDown')) {
        const neighbor = verticalNeighbor(items, current, delta)
        ;(neighbor ?? items[delta > 0 ? 0 : items.length - 1]).focus()
      } else items[(current + delta + items.length) % items.length].focus()
    }

    document.addEventListener('keydown', navigate)
    return () => document.removeEventListener('keydown', navigate)
  }, [menu, input])

  return (
    <div ref={root} class={h.settings.reduceMotion ? 'cc-ui cc-static' : 'cc-ui'}>
      <Panel key={menu ?? 'play'} h={h} />
      {menu && h.message && (
        <div role="status" class="cc-toast">
          {h.message}
        </div>
      )}
    </div>
  )
}

export function show(h: HUD) {
  render(<Overlay h={h} />, document.getElementById('ui')!)
}
