import { stations } from '../../audio/sound'
import { district } from '../../gameplay/locations'
import { dist } from '../../world/graph'
import type { HUD } from '../contract'
import './gameplay.css'

type Props = { h: HUD }

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function distance(meters: number, imperial: boolean) {
  if (imperial)
    return meters < 161 ? Math.round(meters / 0.3048) + ' ft' : (meters / 1609.344).toFixed(1) + ' mi'
  return meters < 1000 ? Math.round(meters) + ' m' : (meters / 1000).toFixed(1) + ' km'
}

function time(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

function keyName(h: HUD, code: string, pad: string) {
  if (h.input.connected) return pad
  return (h.settings.remap[code] || code)
    .replace(/^(Key|Digit|Arrow)/, '')
    .replace(/^(Shift|Control)(Left|Right)$/, '$1')
}

function Objective({ h }: Props) {
  const { mission, destination, pose, objective } = h.game
  const step = mission?.step
  if (!mission && !destination) return null
  // Dialogue is presented as a subtitle, never duplicated in the objective strip.
  const title = mission?.job.name || 'Waypoint'
  const instruction = step?.type === 'dialogue' || objective === title ? '' : objective
  const countdown =
    step?.type === 'defend' && mission ? (step.seconds ?? 10) - mission.hold : (mission?.clock ?? 0)
  return (
    <div class="cc-play-objective">
      <div class="cc-play-job">
        <b>{title}</b>
        {destination && <span>{distance(dist(pose, destination), h.settings.imperial)}</span>}
        {countdown > 0 && <time class={countdown <= 10 ? 'urgent' : ''}>{time(countdown)}</time>}
      </div>
      {instruction && <div class="cc-play-step">{instruction}</div>}
    </div>
  )
}

function Status({ h }: Props) {
  const { heat, progress } = h.game
  return (
    <div class="cc-play-status">
      <div class="cc-play-account">
        <span>{money.format(progress.cash)}</span>
        <button type="button" aria-label="Pause" onClick={() => h.action('Escape')}>
          <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
            <path d="M3 2h4v12H3zm6 0h4v12H9z" />
          </svg>
        </button>
      </div>
      {heat.level > 0 && (
        <div class="cc-play-heat">
          {heat.capture > 0 ? 'Arrest' : heat.searching ? 'Searching' : 'Pursuit'}
          <span role="img" aria-label={'Heat ' + heat.level + ' of 5'}>
            {[1, 2, 3, 4, 5].map((n) => (
              <i key={n} class={n <= heat.level ? 'lit' : ''} />
            ))}
          </span>
          {heat.capture > 0 && <progress aria-label="Arrest" value={heat.capture} max="3" />}
        </div>
      )}
    </div>
  )
}

const icons = {
  Health: 'M6 1h4v5h5v4h-5v5H6v-5H1V6h5Z',
  Armor: 'M8 1 14 3v5q0 4-6 7-6-3-6-7V3Zm0 2v10q4-2 4-5V4.4Z',
  Stamina: 'M9 1h4L9 7h4L4 16l3-7H3Z',
}

function Gauge({ label, value }: { label: keyof typeof icons; value: number }) {
  return (
    <span class={'cc-play-gauge cc-play-' + label.toLowerCase()} data-low={value <= 20}>
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
        <path d={icons[label]} />
      </svg>
      <progress aria-label={label} max="100" value={value} />
    </span>
  )
}

function Radar({ h }: Props) {
  const { pose, progress, driving, walker } = h.game
  return (
    <div class="cc-play-nav">
      <button class="cc-play-radar" type="button" aria-label="Open map" onClick={() => h.action('map')}>
        <canvas id="radar" width="400" height="400" />
        <span>{keyName(h, 'KeyM', 'View')}</span>
      </button>
      <div class="cc-play-location">
        <div class="cc-play-road">{h.road}</div>
        <div class="cc-play-district">{district(pose)}</div>
        <div class="cc-play-gauges">
          <Gauge label="Health" value={progress.health} />
          <Gauge label="Armor" value={progress.armor} />
          {!driving && <Gauge label="Stamina" value={walker.stamina} />}
        </div>
      </div>
    </div>
  )
}

function Instruments({ h }: Props) {
  const { driving, mode, ammo, car, progress } = h.game
  const { imperial, speedometer } = h.settings
  const station = stations[progress.radio - 1]
  const speed = Math.round(Math.abs(car.speed) * (imperial ? 2.23694 : 3.6))
  if (!driving)
    return (
      <div class="cc-play-mode">
        {mode}
        {ammo >= 0 && <span aria-label={ammo + ' ammo'}>{ammo}</span>}
      </div>
    )
  return (
    <div class="cc-play-dash">
      {car.hp < 95 && (
        <div class="cc-play-condition" data-critical={car.hp <= 35}>
          Condition {Math.ceil(car.hp)}%
        </div>
      )}
      {speedometer && (
        <>
          <div class="cc-play-velocity">
            <b aria-label="Gear">{car.speed < -0.3 ? 'R' : car.gear}</b>
            <span>{String(speed).padStart(2, '0')}</span>
            <em>{imperial ? 'MPH' : 'KM/H'}</em>
          </div>
          <progress class="cc-play-rpm" aria-label="Engine RPM" max="7000" value={car.rpm} />
        </>
      )}
      {station && (
        <div class="cc-play-station">
          <svg viewBox="0 0 18 14" aria-hidden="true" stroke="currentColor" stroke-width="2">
            <path d="M1 5v5m4-8v10M9 0v14m4-10v6m4-5v3" />
          </svg>
          {station.name}
        </div>
      )}
    </div>
  )
}

const padPrompt: Record<string, string> = {
  F: 'Y',
  E: 'X',
  R: 'B',
  J: '↑',
  M: 'View',
  T: 'LB',
  Space: 'A',
}

function Prompt({ h }: Props) {
  const { game, input } = h
  if (game.transition) return null
  const match = game.prompt.match(/^(Space|[A-Z])\s+(.+)$/)
  if (game.prompt)
    return (
      <div class="cc-play-prompt">
        {match ? (
          <>
            <kbd>
              {keyName(
                h,
                match[1] === 'Space' ? 'Space' : 'Key' + match[1],
                padPrompt[match[1]] || match[1],
              )}
            </kbd>
            {match[2]}
          </>
        ) : (
          game.prompt
        )}
      </div>
    )
  if (!h.hint) return null
  const move = input.connected
    ? game.driving
      ? 'RT / LT'
      : 'LS'
    : ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((key) => keyName(h, key, '')).join('')
  return (
    <div class="cc-play-prompt cc-play-hint">
      <span>
        <kbd>{move}</kbd>
        {game.driving ? 'Drive' : 'Move'}
      </span>
      <span>
        <kbd>{keyName(h, 'Space', 'A')}</kbd>
        {game.driving ? 'Handbrake' : 'Jump'}
      </span>
      <span>
        <kbd>{keyName(h, 'KeyF', 'Y')}</kbd>
        {game.driving ? 'Exit' : 'Enter car'}
      </span>
    </div>
  )
}

function Subtitle({ text }: { text: string }) {
  const line = text.match(/^(.+?)\s+[/•]\s+(.+)$/)
  return (
    <div class="cc-play-subtitle" role="status">
      {line && <b>{line[1]}</b>}
      {line ? line[2] : text}
    </div>
  )
}

export function Gameplay({ h }: Props) {
  const { game, settings, dialogue, message } = h
  const sub = settings.subtitles ? dialogue : ''
  return (
    <div
      class="cc-play"
      data-motion={!settings.reduceMotion}
      style={{ '--cc-play-scale': settings.hud }}
    >
      <Radar h={h} />
      <Status h={h} />
      <div class="cc-play-notes">
        <Objective h={h} />
        {message && message !== dialogue && (
          <div class="cc-play-notice" role="status" key={message}>
            {message}
          </div>
        )}
      </div>
      <Instruments h={h} />
      {!game.driving && game.aiming && <div class="cc-play-reticle" aria-hidden="true" />}
      {game.banner ? (
        <div class="cc-play-banner" role="alert">
          {game.banner}
        </div>
      ) : (
        <div class="cc-play-captions">{sub ? <Subtitle text={sub} /> : <Prompt h={h} />}</div>
      )}
    </div>
  )
}
