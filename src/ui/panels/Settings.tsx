import { useEffect, useState } from 'preact/hooks'
import { bindings } from '../../core/input'
import { views, type Shot } from '../../debug/bookmarks'
import models from '../../gameplay/vehicles.json'
import { filters, presets, seasons, weatherTypes } from '../../render/options'
import type { HUD } from '../contract'
import { Frame } from './Frame'
import './settings.css'

type Props = { h: HUD }
const percent = (n: number) => Math.round(n * 100) + '%'
const degrees = (n: number) => n + '°'
const meters = (n: number) => n + ' m'
const time = (hour: number) => {
  const mins = Math.round(hour * 60) % 1440
  return [Math.floor(mins / 60), mins % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

function apply(h: HUD, patch: Partial<HUD['settings']>) {
  Object.assign(h.settings, patch)
  h.action('apply')
}

function Tabs({
  items,
  active,
  change,
}: {
  items: string[]
  active: string
  change: (item: string) => void
}) {
  return (
    <div class="cc-config-tabs" role="group" aria-label="Sections">
      {items.map((item, i) => (
        <button
          key={item}
          data-autofocus={i === 0 || undefined}
          aria-pressed={item === active}
          onClick={() => change(item)}
        >
          {item}
        </button>
      ))}
    </div>
  )
}

function Slider({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.01,
  format = percent,
  change,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  format?: (n: number) => string
  change: (n: number) => void
}) {
  return (
    <label class="cc-config-row cc-config-slider">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        style={{ '--fill': percent((value - min) / (max - min)) }}
        onInput={(e) => change(e.currentTarget.valueAsNumber)}
      />
      <span aria-hidden="true">{format(value)}</span>
    </label>
  )
}

function Select({
  label,
  options,
  value,
  change,
}: {
  label: string
  options: string[]
  value: string
  change: (value: string) => void
}) {
  return (
    <label class="cc-config-row">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => change(e.currentTarget.value)}>
        {options.map((s) => (
          <option key={s} value={s}>
            {s[0].toUpperCase() + s.slice(1)}
          </option>
        ))}
      </select>
    </label>
  )
}

function Toggle({
  label,
  on,
  toggle,
  cost,
}: {
  label: string
  on: boolean
  toggle: () => void
  cost?: string
}) {
  return (
    <button
      class="cc-config-row cc-config-toggle"
      aria-pressed={on}
      aria-label={label + (on ? ' on' : ' off')}
      onClick={toggle}
    >
      <span>{label}</span>
      {cost && <small>{cost}</small>}
      <b>{on ? 'On' : 'Off'}</b>
    </button>
  )
}

const effectNames: Record<string, string> = {
  bloom: 'Bloom',
  shadows: 'Shadows',
  ao: 'Ambient occlusion',
  ssr: 'Screen space reflections',
  aa: 'Anti-aliasing',
  motionBlur: 'Motion blur',
  dof: 'Depth of field',
  sharpen: 'Sharpen',
  lut: 'Color grading',
  vignette: 'Vignette',
  grain: 'Film grain',
  aberration: 'Chromatic aberration',
  dirt: 'Lens dirt',
  particles: 'Particles',
  fog: 'Fog',
}
const ms = (value: number | undefined) => (value == null ? 'n/a' : value.toFixed(2) + ' ms')

function Effects({ h, debug }: Props & { debug?: boolean }) {
  const { effects, costs } = h.view.state
  // The renderer batches grading and lens effects in the composite pass.
  // Only label an individual pass with a time when the GPU reported one.
  return (
    <>
      {debug && (
        <p class="cc-config-note">
          Scene {ms(costs.scene)} · Composite {ms(costs.composite)}
          <br />
          GPU estimates group combined effects.
        </p>
      )}
      {Object.keys(effects)
        .sort((a, b) => Number(b === 'bloom') - Number(a === 'bloom'))
        .map((key) => (
          <Toggle
            key={key}
            label={effectNames[key] ?? key}
            on={effects[key]}
            cost={debug && effects[key] && costs[key] != null ? ms(costs[key]) : undefined}
            toggle={() => h.action('effect:' + key)}
          />
        ))}
      {h.settings.reduceMotion && <p class="cc-config-note">Reduce motion overrides motion blur.</p>}
    </>
  )
}

function Preset({ h }: Props) {
  return (
    <Select
      label="Preset"
      options={Object.keys(presets)}
      value={h.view.state.preset}
      change={(name) => h.action('preset:' + name)}
    />
  )
}

function Resolution({ h }: Props) {
  const v = h.view.state
  return (
    <>
      <Toggle label="Dynamic resolution" on={v.dynamic} toggle={() => apply(h, { auto: !v.dynamic })} />
      <Slider
        label="Resolution scale"
        min={0.5}
        value={v.scale}
        change={(scale) => apply(h, { scale, auto: false, preset: 'Custom' })}
      />
    </>
  )
}

function Graphics({ h }: Props) {
  const s = h.settings
  const v = h.view.state
  return (
    <>
      <Preset h={h} />
      <Resolution h={h} />
      <Slider
        label="Field of view"
        min={40}
        max={100}
        step={1}
        format={degrees}
        value={s.fov}
        change={(fov) => apply(h, { fov })}
      />
      <Select
        label="Filter"
        options={filters}
        value={s.filter}
        change={(filter) => apply(h, { filter })}
      />
      {!v.effects.lut && (
        <p class="cc-config-note">Enable color grading in Effects to see the filter.</p>
      )}
      <h3 class="cc-tag">World detail</h3>
      <Slider
        label="View distance"
        value={s.distance}
        min={320}
        max={1200}
        step={20}
        format={meters}
        change={(distance) => apply(h, { distance })}
      />
      <Slider
        label="Traffic"
        value={s.traffic}
        step={0.05}
        change={(traffic) => apply(h, { traffic })}
      />
      <Slider label="Pedestrians" value={s.peds} step={0.05} change={(peds) => apply(h, { peds })} />
      <Slider
        label="Foliage"
        value={s.foliage}
        step={0.05}
        change={(foliage) => apply(h, { foliage })}
      />
      <Slider
        label="Particle density"
        value={s.particles}
        step={0.05}
        change={(particles) => apply(h, { particles })}
      />
    </>
  )
}

function Accessibility({ h }: Props) {
  const s = h.settings
  return (
    <>
      <Toggle label="Subtitles" on={s.subtitles} toggle={() => apply(h, { subtitles: !s.subtitles })} />
      <Toggle
        label="Reduce motion"
        on={s.reduceMotion}
        toggle={() => apply(h, { reduceMotion: !s.reduceMotion })}
      />
      <Toggle
        label="Colorblind-safe map"
        on={s.colorblind}
        toggle={() => apply(h, { colorblind: !s.colorblind })}
      />
      <Slider
        label="HUD scale"
        min={0.75}
        max={1.5}
        step={0.05}
        value={s.hud}
        change={(hud) => apply(h, { hud })}
      />
      <Toggle
        label="Speedometer"
        on={s.speedometer}
        toggle={() => apply(h, { speedometer: !s.speedometer })}
      />
      <Select
        label="Units"
        value={s.imperial ? 'Imperial' : 'Metric'}
        options={['Imperial', 'Metric']}
        change={(units) => apply(h, { imperial: units === 'Imperial' })}
      />
    </>
  )
}

function Audio({ h }: Props) {
  const s = h.settings
  return (
    <>
      <Slider label="Master" value={s.master} change={(master) => apply(h, { master })} />
      <Slider label="Engine" value={s.engine} change={(engine) => apply(h, { engine })} />
      <Slider label="Sound effects" value={s.effects} change={(effects) => apply(h, { effects })} />
      <Slider label="Radio" value={s.radio} change={(radio) => apply(h, { radio })} />
    </>
  )
}

const keyName = (code: string) =>
  code
    .replace(/^(Key|Digit)/, '')
    .replace(/(Left|Right)$/, ' $1')
    .trim()

function Controls({ h }: Props) {
  const { input, settings: s } = h
  useEffect(
    () => () => {
      input.binding = ''
    },
    [input],
  )
  return (
    <>
      <Slider
        label="Look sensitivity"
        value={s.sensitivity}
        min={0.2}
        max={3}
        step={0.05}
        format={(n) => n.toFixed(2) + '×'}
        change={(sensitivity) => apply(h, { sensitivity })}
      />
      <Toggle
        label="Invert vertical look"
        on={s.invert}
        toggle={() => apply(h, { invert: !s.invert })}
      />
      <Toggle label="Gamepad" on={s.gamepad} toggle={() => apply(h, { gamepad: !s.gamepad })} />
      {s.gamepad && (
        <p class="cc-config-note">
          {input.connected ? 'Gamepad connected.' : 'Press a button to connect a gamepad.'} Left stick
          moves or steers. Right stick looks around. RT accelerates, LT reverses. A jumps or pulls the
          handbrake. Y enters or exits.
        </p>
      )}
      <h3 class="cc-tag">Key bindings</h3>
      <p class="cc-config-note">Choose an action and press a key. Matching keys swap. Esc cancels.</p>
      <div class="cc-config-keys">
        {Object.entries(bindings).map(([code, label]) => (
          <button
            key={code}
            class="cc-config-row"
            aria-pressed={input.binding === code}
            onClick={() => h.action('bind:' + code)}
          >
            <span>{label}</span>
            <kbd>{input.binding === code ? 'Press a key' : keyName(input.remap[code] || code)}</kbd>
          </button>
        ))}
      </div>
      <button
        class="cc-btn"
        onClick={() => {
          input.binding = ''
          input.remap = {}
          apply(h, { remap: input.remap })
        }}
      >
        Reset bindings
      </button>
    </>
  )
}

function Settings({ h }: Props) {
  const [section, setSection] = useState('Graphics')
  return (
    <Frame h={h} title="Settings" eyebrow={'Circle City · ' + h.view.state.backend} class="cc-config">
      <Tabs
        items={['Graphics', 'Effects', 'Controls', 'Audio', 'Accessibility']}
        active={section}
        change={(name) => {
          h.input.binding = ''
          setSection(name)
        }}
      />
      {section === 'Graphics' && <Graphics h={h} />}
      {section === 'Effects' && <Effects h={h} />}
      {section === 'Controls' && <Controls h={h} />}
      {section === 'Audio' && <Audio h={h} />}
      {section === 'Accessibility' && <Accessibility h={h} />}
    </Frame>
  )
}

function World({ h }: Props) {
  const v = h.view.state
  return (
    <>
      <Slider
        label="Time of day"
        value={v.hour}
        min={0}
        max={23.95}
        step={0.05}
        format={time}
        change={(n) => {
          v.hour = n
        }}
      />
      <Select
        label="Weather"
        options={weatherTypes}
        value={v.weather}
        change={(s) => {
          v.weather = s
        }}
      />
      <Select
        label="Season"
        options={seasons}
        value={v.season}
        change={(s) => {
          v.season = s
        }}
      />
      <Slider
        label="Wanted level"
        min={0}
        max={5}
        step={1}
        value={h.game.heat.level}
        format={String}
        change={(level) => h.action('heat:' + level)}
      />
      <h3 class="cc-tag">Toggle overlays</h3>
      <div class="cc-config-grid">
        <button class="cc-btn" onClick={() => h.action('chunks')}>
          Chunk borders
        </button>
        <button class="cc-btn" onClick={() => h.action('lanes')}>
          Lane graph
        </button>
        <button class="cc-btn" onClick={() => h.action('colliders')}>
          Colliders
        </button>
      </div>
      <h3 class="cc-tag">Spawn vehicle</h3>
      <div class="cc-config-grid">
        {Object.entries(models).map(([id, model]) => (
          <button key={id} class="cc-btn" onClick={() => h.action('spawn:' + id)}>
            {model.name}
          </button>
        ))}
      </div>
    </>
  )
}

function Debug({ h }: Props) {
  const {
    view: { state: v },
    stats: s,
  } = h
  const [section, setSection] = useState('Effects')
  const metrics = {
    FPS: s.fps.toFixed(1),
    'CPU ms': s.cpu.toFixed(2),
    'GPU ms': s.gpu ? s.gpu.toFixed(2) : 'n/a',
    'Heap MB': s.heap?.toFixed(1) ?? 'n/a',
    Draws: s.draws,
    Triangles: s.triangles.toLocaleString('en-US'),
    Textures: s.textures,
    Geometries: s.geometries,
  }
  return (
    <Frame
      h={h}
      title="Telemetry"
      eyebrow={'F3 · ' + v.backend + ' · ' + percent(v.scale)}
      width="dock"
      class="cc-config cc-config-dock"
    >
      <dl class="cc-config-stats">
        {Object.entries(metrics).map(([key, n]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <Tabs items={['Effects', 'World', 'Camera']} active={section} change={setSection} />
      {section === 'Effects' && (
        <>
          <Preset h={h} />
          <div class="cc-config-grid">
            <button class="cc-btn" onClick={() => h.action('tone')}>
              {v.aces ? 'ACES' : 'AgX'}
            </button>
            <button class="cc-btn" aria-pressed={v.wire} onClick={() => h.action('wire')}>
              Wire {v.wire ? 'on' : 'off'}
            </button>
          </div>
          <Resolution h={h} />
          <Effects h={h} debug />
        </>
      )}
      {section === 'World' && <World h={h} />}
      {section === 'Camera' && (
        <>
          <button class="cc-btn cc-primary" onClick={() => h.action('photo')}>
            Free camera
          </button>
          <h3 class="cc-tag">Teleport to bookmark</h3>
          <div class="cc-config-grid">
            {(Object.keys(views) as Shot[]).map((id) => (
              <button key={id} class="cc-btn" onClick={() => h.jump(id)}>
                {views[id].label}
              </button>
            ))}
          </div>
        </>
      )}
    </Frame>
  )
}

function Photo({ h }: Props) {
  const v = h.view.state
  const { action } = h
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      const capture = hidden && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)
      if (!capture && e.code !== 'KeyH') return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      if (capture) action('capture')
      else setHidden((current) => !current)
    }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  }, [action, hidden])
  if (hidden)
    return (
      <button class="cc-config-restore cc-btn" onClick={() => setHidden(false)}>
        Show HUD · H
      </button>
    )
  return (
    <Frame
      h={h}
      title="Photo mode"
      eyebrow={'Free camera · ' + meters(v.radius)}
      width="dock"
      class="cc-config cc-config-dock"
    >
      <div class="cc-config-grid">
        <button class="cc-btn cc-primary" data-autofocus onClick={() => h.action('capture')}>
          Capture PNG
        </button>
        <button class="cc-btn" onClick={() => setHidden(true)}>
          Hide HUD · H
        </button>
      </div>
      <p class="cc-config-note">
        Drag to look. WASD moves the camera. Q and E change height. Hold Shift for speed or Ctrl for
        precision. With the HUD hidden, Enter saves a PNG and H restores the controls.
      </p>
      <h3 class="cc-tag">Lens</h3>
      <Slider
        label="Field of view"
        min={15}
        max={110}
        step={1}
        value={v.fov}
        format={degrees}
        change={(n) => {
          v.fov = n
        }}
      />
      <Slider
        label="Focus"
        min={0.5}
        max={100}
        step={0.5}
        value={v.focus}
        format={meters}
        change={(n) => {
          v.focus = n
        }}
      />
      <Slider
        label="Aperture"
        value={v.aperture}
        change={(n) => {
          v.aperture = n
        }}
      />
      {!v.effects.dof && (
        <Toggle label="Depth of field" on={false} toggle={() => h.action('effect:dof')} />
      )}
      <h3 class="cc-tag">Finish</h3>
      <Select
        label="Filter"
        options={filters}
        value={v.filter}
        change={(s) => {
          v.filter = s
        }}
      />
      {!v.effects.lut && (
        <Toggle label="Color grading" on={false} toggle={() => h.action('effect:lut')} />
      )}
      <Slider
        label="Exposure"
        min={0.1}
        max={3}
        value={v.exposure}
        format={(n) => n.toFixed(2) + '×'}
        change={(n) => {
          v.exposure = n
        }}
      />
      <Slider
        label="Grain"
        value={v.grain}
        change={(n) => {
          v.grain = n
        }}
      />
      {!v.effects.grain && (
        <Toggle label="Film grain" on={false} toggle={() => h.action('effect:grain')} />
      )}
      <Toggle
        label="Frame borders"
        on={v.borders}
        toggle={() => {
          v.borders = !v.borders
        }}
      />
    </Frame>
  )
}

export function SettingsPanels({ h }: Props) {
  if (h.menu === 'debug') return <Debug h={h} />
  if (h.menu === 'photo') return <Photo h={h} />
  if (h.menu === 'settings') return <Settings h={h} />
  return null
}
