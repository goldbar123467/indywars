import { render } from 'preact'
import { views, type Shot } from '../debug/bookmarks'
import { presets, type Preset, type View } from '../render/view'
import { base } from '../world/assets'
import type { Stats } from '../debug/metrics'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow/latin-600.css'
import './hud.css'

export type Menu = 'pause' | 'credits' | 'debug' | null
export type HUD = {
  menu: Menu
  view: View
  stats: Stats
  speed: number
  road: string
  hint: boolean
  message: string
  pad: boolean
  mapFile: string
  action: (key: string) => void
  jump: (shot: Shot) => void
}
function Flag() {
  return (
    <svg viewBox="0 0 46 34" width="43" aria-hidden="true">
      <g transform="translate(10 2) skewX(-16)">
        <path fill="#ff671c" d="M0 0H36V30H0Z" />
        <path
          fill="#fff3da"
          d="M0 0h9v10H0zm18 0h9v10h-9zM9 10h9v10H9zm18 0h9v10h-9zM0 20h9v10H0zm18 0h9v10h-9z"
        />
      </g>
    </svg>
  )
}
const controls = [
  ['W S', 'Drive / reverse'],
  ['A D', 'Steer'],
  ['Space', 'Brake'],
  ['Drag', 'Look around'],
  ['R', 'Reset car'],
  ['F3', 'Developer tools'],
]
function MenuPanel({ menu, view, stats: s, mapFile, action, jump }: HUD) {
  const { state: v } = view
  return (
    <section class={'panel ' + menu} role="dialog" aria-label={menu || ''}>
      <button class="close" onClick={() => action('Escape')} aria-label="Close">
        ×
      </button>
      {menu === 'pause' ? (
        <>
          <small>Mile Square</small>
          <h2>Paused</h2>
          <div class="controls">
            {controls.map(([key, name]) => (
              <div key={key}>
                <kbd>{key}</kbd>
                {name}
              </div>
            ))}
          </div>
          <p>
            Gamepad · RT / LT drive and reverse, left stick steers, A brakes. Right stick looks around.
          </p>
          <div class="actions">
            <button class="primary" onClick={() => action('Escape')}>
              Resume
            </button>
            <button onClick={() => action('KeyR')}>Reset</button>
            <button onClick={() => action('save')}>Save position</button>
            <button onClick={() => action('load')}>Load position</button>
            <button onClick={() => action('F3')}>Developer tools</button>
            <button onClick={() => action('credits')}>Credits</button>
          </div>
        </>
      ) : menu === 'credits' ? (
        <>
          <small>Circle City</small>
          <h2>Credits</h2>
          <p>
            Original geometry built with Blender. Rendered with Three.js. Vehicle simulation by Rapier.
          </p>
          <p>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap contributors (ODbL)
            </a>
          </p>
          <p>
            <a href={base + mapFile} download>
              Download district data
            </a>{' '}
            ·{' '}
            <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">
              ODbL 1.0
            </a>
          </p>
          <p>
            Jeremy Tribby · <a href="/barlow-OFL.txt">Barlow</a> and{' '}
            <a href="/barlow-condensed-OFL.txt">Barlow Condensed</a> · SIL OFL 1.1
          </p>
          <button onClick={() => action('Escape')}>Back</button>
        </>
      ) : (
        <>
          <small>F3 · {v.backend}</small>
          <h2>Telemetry</h2>
          <dl>
            {Object.entries({
              FPS: s.fps.toFixed(1),
              'CPU ms': s.cpu.toFixed(2),
              'GPU ms': s.gpu ? s.gpu.toFixed(2) : 'n/a',
              Draws: s.draws,
              Triangles: s.triangles.toLocaleString(),
              Textures: s.textures,
              Geometries: s.geometries,
              'Heap MB': s.heap?.toFixed(1) ?? 'n/a',
            }).map(([k, a]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
          <label>
            Preset
            <select value={v.preset} onChange={(e) => view.quality(e.currentTarget.value as Preset)}>
              {Object.keys(presets).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Scale · {Math.round(v.scale * 100)}%
            <input
              type="range"
              min="50"
              max="100"
              value={v.scale * 100}
              onInput={(e) => {
                v.preset = 'Custom'
                v.scale = +e.currentTarget.value / 100
                view.resize()
              }}
            />
          </label>
          <div class="actions">
            <button onClick={() => view.toggleBloom(!v.bloom)}>Bloom {v.bloom ? 'on' : 'off'}</button>
            <button onClick={() => view.toggleTone()}>{v.aces ? 'ACES' : 'AgX'}</button>
            <button onClick={() => view.toggleWire()}>Wire {v.wire ? 'on' : 'off'}</button>
            <button onClick={() => action('KeyR')}>Reset</button>
          </div>
          <h3>Camera bookmarks</h3>
          <div class="actions">
            {(Object.keys(views) as Shot[]).map((k) => (
              <button key={k} onClick={() => jump(k)}>
                {views[k].label}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
export function show(h: HUD) {
  const mph = Math.round(Math.abs(h.speed) * 2.23694)
  return render(
    <>
      <div class="brand">
        <Flag />
        <h1>Circle City</h1>
        <span>Free drive</span>
      </div>
      <button class="pauseBtn" aria-label="Pause" onClick={() => h.action('Escape')}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor">
          <path d="M4 2h4v16H4zm8 0h4v16h-4z" />
        </svg>
      </button>
      <div class="map">
        <canvas width="360" height="360" id="radar" />
        <div class="road">
          {h.road}
          <small>Mile Square</small>
        </div>
      </div>
      <div class="dash">
        <div class="velocity">
          <b>{h.speed < -0.3 ? 'R' : 'D'}</b>
          <strong>{mph.toString().padStart(2, '0')}</strong>
          <em>MPH</em>
        </div>
        <div class="meter">
          {Array.from({ length: 22 }, (_, i) => (
            <i key={i} class={i <= mph / 4.5 ? 'hot' : ''} />
          ))}
        </div>
      </div>
      {h.hint && !h.menu && (
        <div class="hint">
          {h.pad ? (
            <>
              <kbd>RT</kbd> Drive <kbd>LT</kbd> Reverse <kbd>LS</kbd> Steer
            </>
          ) : (
            <>
              <kbd>WASD</kbd> Drive <kbd>Space</kbd> Brake <kbd>R</kbd> Reset
            </>
          )}
        </div>
      )}
      {h.menu && (
        <div class={'layer ' + (h.menu === 'debug' ? 'clear' : '')}>
          <MenuPanel {...h} />
        </div>
      )}
      {h.message && <div class="toast">{h.message}</div>}
    </>,
    document.querySelector('#ui')!,
  )
}
