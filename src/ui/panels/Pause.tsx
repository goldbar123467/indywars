import { useState } from 'preact/hooks'
import { slots, type Upgrades } from '../../core/save'
import { district } from '../../gameplay/locations'
import vehicles from '../../gameplay/vehicles.json'
import type { HUD } from '../contract'
import { Frame } from './Frame'
import './pause.css'

type Props = { h: HUD }
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}).format
const timestamp = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })
const pad = (n: number) => String(n).padStart(2, '0')
const elapsed = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s % 60)].map(pad).join(':')
const dateLabel = (ms: number) =>
  ms && Number.isFinite(new Date(ms).getTime()) ? timestamp.format(ms) : 'Legacy save'

function ticketNote({ mission, objective, driving, car }: HUD['game']) {
  if (mission?.step?.type === 'dialogue') return mission.job.desc
  return objective || mission?.job.desc || (driving ? vehicles[car.model].name : 'On foot')
}

// Keep the trigger focused for keyboard and controller navigation. Moving away cancels.
function Action({
  h,
  cmd,
  label,
  confirm,
  style = '',
}: Props & {
  cmd: string
  label: string
  confirm?: string
  style?: string
}) {
  const [pending, setPending] = useState(false)
  return (
    <button
      class={'cc-btn ' + (pending ? 'cc-primary' : style)}
      onBlur={() => setPending(false)}
      onClick={(e) => {
        if (confirm && !pending) {
          e.currentTarget.focus()
          setPending(true)
        } else {
          setPending(false)
          h.action(cmd)
        }
      }}
    >
      {pending ? confirm : label}
    </button>
  )
}

function Ticket({
  label,
  title,
  note,
  value,
}: {
  label: string
  title: string
  note: string
  value: string
}) {
  return (
    <div class="cc-pause-ticket">
      <div>
        <div class="cc-tag">{label}</div>
        <h3 class="cc-headline">{title}</h3>
        <p>{note}</p>
      </div>
      <div class="cc-headline">{value}</div>
    </div>
  )
}

function CurrentJob({ h }: Props) {
  const { mission } = h.game
  if (!mission) return null
  return (
    <>
      <Ticket
        label="In progress"
        title={mission.job.name}
        note={ticketNote(h.game)}
        value={money(mission.job.cash)}
      />
      <div class="cc-pause-actions">
        <button class="cc-btn cc-primary" onClick={() => h.action('resume')}>
          Resume
        </button>
        <Action
          h={h}
          cmd="retry"
          label={mission.checkpoint ? 'Retry checkpoint' : 'Restart job'}
          confirm="Retry now?"
        />
        <Action h={h} cmd="abort" label="Leave job" confirm="Leave job?" style="cc-danger" />
      </div>
    </>
  )
}

function Jobs({ h }: Props) {
  const { game } = h
  const [story, setStory] = useState(!game.mission || game.mission.job.kind === 'story')
  const jobs = game.jobs.filter((job) => (job.kind === 'story') === story)
  return (
    <Frame h={h} title="Jobs" eyebrow="Dispatch" width="wide">
      <CurrentJob h={h} />
      <div class="cc-pause-actions">
        {[true, false].map((isStory) => (
          <button
            class={'cc-btn' + (story === isStory ? ' cc-primary' : '')}
            key={String(isStory)}
            data-autofocus={story === isStory || undefined}
            aria-pressed={story === isStory}
            onClick={() => setStory(isStory)}
          >
            {isStory ? 'Story' : 'Side jobs'}
          </button>
        ))}
      </div>
      {jobs.map((job, i) => {
        const unlocked = game.unlocked(job)
        const active = game.mission?.job.id === job.id
        const done = game.progress.done.includes(job.id)
        return (
          <section key={job.id} aria-label={job.name} class="cc-pause-row cc-pause-job">
            <div class="cc-pause-order cc-headline">{story ? pad(i + 1) : job.kind}</div>
            <div class="cc-pause-copy">
              <h3 class="cc-headline">
                {job.name} <span class="cc-tag">{job.client}</span>
              </h3>
              <p>{unlocked ? job.desc : i ? 'Finish ' + jobs[i - 1].name + ' to unlock.' : 'Locked'}</p>
            </div>
            <span class="cc-pause-pay">{money(job.cash)}</span>
            {active || !unlocked ? (
              <span class="cc-pause-state cc-tag">{active ? 'Active' : 'Locked'}</span>
            ) : (
              <Action
                h={h}
                cmd={'job:' + job.id}
                label={done ? 'Replay' : 'Start'}
                confirm={game.mission ? 'Switch jobs?' : undefined}
                style={done ? '' : 'cc-primary'}
              />
            )}
          </section>
        )
      })}
    </Frame>
  )
}

function Saves({ h }: Props) {
  return (
    <Frame h={h} title={h.inTitle ? 'Load game' : 'Save / Load'} eyebrow="Local saves" width="wide">
      <p class="cc-pause-note">
        Saves stay in this browser.{' '}
        {h.game.mission && !h.inTitle && 'Finish the job to save its progress.'}
      </p>
      {slots.map((id) => {
        const save = h.slots[id]
        const label = id === 'auto' ? 'Autosave' : 'Slot ' + pad(+id)
        return (
          <section class="cc-pause-row cc-pause-slot" key={id} aria-label={label}>
            <div class="cc-pause-order cc-headline">{label}</div>
            <div class="cc-pause-copy">
              {save ? (
                <>
                  <h3 class="cc-headline">
                    {district(save.onFoot ?? save.car)} · {money(save.progress.cash)}
                  </h3>
                  <p>
                    {vehicles[save.model].name} · {dateLabel(save.time)}
                  </p>
                </>
              ) : (
                <p>Empty</p>
              )}
            </div>
            <div class="cc-pause-actions">
              {id !== 'auto' && !h.inTitle && (
                <Action
                  h={h}
                  cmd={'save:' + id}
                  label="Save"
                  confirm={save ? 'Overwrite?' : undefined}
                />
              )}
              {save && (
                <>
                  <Action
                    h={h}
                    cmd={'load:' + id}
                    label="Load"
                    confirm={h.inTitle ? undefined : 'Load now?'}
                    style="cc-primary"
                  />
                  <Action
                    h={h}
                    cmd={'delete:' + id}
                    label="Delete"
                    confirm="Delete?"
                    style="cc-danger"
                  />
                </>
              )}
            </div>
          </section>
        )
      })}
    </Frame>
  )
}

function Stats({ h }: Props) {
  const { progress: p, jobs } = h.game
  const s = p.stats
  const story = jobs.filter((job) => job.kind === 'story')
  const cleared = story.filter((job) => p.done.includes(job.id)).length
  const distance = (meters: number) =>
    h.settings.imperial ? (meters / 1609.344).toFixed(2) + ' mi' : (meters / 1000).toFixed(2) + ' km'
  const best = Math.round(s.bestLap * 100)
  const totals = {
    'Play time': elapsed(s.playSeconds),
    'Golden barrels': p.gold.length + ' / ' + h.game.gold.length,
    'Behind the wheel': distance(s.distance),
    'Stunt jumps': p.jumps.length + ' / ' + h.game.ramps.length,
    'On foot': distance(s.foot),
    'Cars stored': Object.keys(p.garage).length,
    'Taxi fares': s.fares,
    Escapes: s.escapes,
    Deliveries: s.deliveries,
    Crashes: s.crashes,
    Races: s.races,
    Arrests: s.arrests,
    'Best lap': best
      ? Math.floor(best / 6000) + ':' + pad(Math.floor(best / 100) % 60) + '.' + pad(best % 100)
      : 'Unranked',
  }
  return (
    <Frame h={h} title="Stats" eyebrow="Driver record">
      <Ticket
        label="Circle City"
        title="Dez Calloway"
        note={cleared + ' of ' + story.length + ' story jobs complete'}
        value={money(p.cash)}
      />
      <dl class="cc-pause-totals">
        {Object.entries(totals).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Frame>
  )
}

const swatches = {
  'Race orange': '#ff6020',
  Crimson: '#c9243d',
  'Track gold': '#ffc431',
  Mint: '#50cab2',
  'River blue': '#2666d9',
  Violet: '#9352d8',
  Limestone: '#f5f0db',
  Graphite: '#252c37',
}

function FinishPreview({ paint, rims }: Upgrades) {
  const color = (hex: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? hex : fallback)
  return (
    <svg class="cc-pause-finish" viewBox="0 0 320 128" aria-hidden="true">
      <path fill={color(paint, '#738694')} d="M0 0h320v84l-110 5a61 61 0 1 0-114 1L0 94Z" />
      <path fill="#ffffff36" d="M0 10L320 1v5L0 18Zm0 18l91-1-18 16L0 47Z" />
      <path fill="#06152466" d="M0 72l86 5 9 13L0 94Zm320-39-85 8-14 14 99-13Z" />
      <path stroke="#0d1c2f99" stroke-width="2" d="M249 0l-9 86" />
      <path fill="#121925" d="M11 59h48l-9 5H11zm207-38 59-2-21 5-29 1Z" />
      <g transform="translate(153 68)">
        <circle r="54" fill="#101720" stroke="#020a14" stroke-width="4" />
        <circle r="45" fill="#070e18" stroke="#34404c" stroke-dasharray="3 3" stroke-width="2" />
        <circle r="28" fill="#586673" stroke="#788894" stroke-width="2" />
        <circle r="23" fill="none" stroke="#162332" stroke-dasharray="2 4" stroke-width="3" />
        <path fill="#df4819" d="M-32-13l9-4 8 5v24l-8 5-9-4Z" />
        <g fill={color(rims, '#c1c6c8')}>
          <circle r="36" fill="none" stroke={color(rims, '#c1c6c8')} stroke-width="5" />
          {[0, 72, 144, 216, 288].map((angle) => (
            <path key={angle} transform={'rotate(' + angle + ')'} d="M-4 0L-8-35H3L6 0Z" />
          ))}
          <circle r="10" />
        </g>
        <circle r="6" fill="#081e30" stroke="#fff8" stroke-width="1.5" />
        <path fill="#ff6426" d="M-1-3h4L1 3h-4Z" />
      </g>
    </svg>
  )
}

function Garage({ h }: Props) {
  const {
    car,
    driving,
    progress: { cash, garage },
  } = h.game
  const current = garage[car.model]
  return (
    <Frame h={h} title="Kit’s garage" eyebrow="Fountain Square" width="wide">
      <Ticket
        label={driving ? 'Current vehicle' : 'Parked vehicle'}
        title={vehicles[car.model].name}
        note={Math.round(car.hp) + '% condition'}
        value={money(cash)}
      />
      <div class="cc-pause-workshop">
        <section>
          <h3 class="cc-tag">Service</h3>
          <p class="cc-pause-note">
            {driving
              ? 'A respray repairs damage and clears heat.'
              : 'Drive a stored vehicle to customize it.'}
          </p>
          <div class="cc-pause-actions">
            <button
              class="cc-btn"
              disabled={!driving || car.hp >= 100 || cash < 100}
              onClick={() => h.action('upgrade:repair')}
            >
              Repair · $100
            </button>
            <button
              class="cc-btn"
              disabled={!driving || cash < 200}
              onClick={() => h.action('upgrade:respray')}
            >
              Respray · $200
            </button>
          </div>
          {current ? (
            <>
              {(['engine', 'brakes', 'tires'] as const).map((part) => (
                <div key={part} class="cc-pause-row cc-pause-tuning">
                  <span class="cc-headline">{part}</span>
                  <span class="cc-pause-grade" aria-label={'Level ' + current[part] + ' of 3'}>
                    {[1, 2, 3].map((level) => (
                      <i key={level} class={level <= current[part] ? 'fitted' : ''} />
                    ))}
                  </span>
                  <button
                    class="cc-btn"
                    aria-label={'Upgrade ' + part + ' for $350'}
                    disabled={!driving || current[part] >= 3 || cash < 350}
                    onClick={() => h.action('upgrade:' + part)}
                  >
                    {current[part] >= 3 ? 'Max' : '+ $350'}
                  </button>
                </div>
              ))}
              {(['paint', 'rims'] as const).map((part) => (
                <div key={part}>
                  <h3 class="cc-tag">{part} · Free</h3>
                  <div class="cc-pause-swatches">
                    {Object.entries(swatches).map(([name, color]) => (
                      <button
                        key={name}
                        style={{ background: color }}
                        aria-label={name + ' ' + part}
                        title={name}
                        disabled={!driving}
                        aria-pressed={current[part] === color}
                        onClick={() => h.action(part + ':' + color)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <button class="cc-btn cc-primary" disabled={!driving} onClick={() => h.action('store')}>
              Store vehicle
            </button>
          )}
        </section>
        <section>
          {current && <FinishPreview {...current} />}
          <h3 class="cc-tag">Stored vehicles</h3>
          {(Object.keys(vehicles) as (keyof typeof vehicles)[])
            .filter((model) => garage[model])
            .map((model) => (
              <div key={model} class="cc-pause-row">
                <span class="cc-headline">{vehicles[model].name}</span>
                {driving && model === car.model ? (
                  <span class="cc-tag">Current</span>
                ) : (
                  <button class="cc-btn" onClick={() => h.action('ride:' + model)}>
                    Drive
                  </button>
                )}
              </div>
            ))}
        </section>
      </div>
    </Frame>
  )
}

const links = [
  ['map', 'Map'],
  ['jobs', 'Jobs'],
  ['garage', 'Garage'],
  ['stats', 'Stats'],
  ['saves', 'Save / Load'],
  ['settings', 'Settings'],
  ['photo', 'Photo mode'],
  ['KeyR', 'Recover vehicle'],
  ['credits', 'Credits'],
]

export function Pause({ h }: Props) {
  const { game } = h
  switch (h.menu) {
    case 'jobs':
      return <Jobs h={h} />
    case 'saves':
      return <Saves h={h} />
    case 'stats':
      return <Stats h={h} />
    case 'garage':
      return <Garage h={h} />
    case 'failed':
      return (
        <Frame h={h} title="Job failed" eyebrow={game.mission?.job.name} width="narrow" back={false}>
          <p class="cc-pause-note" role="alert">
            {game.failed}
          </p>
          <div class="cc-pause-actions">
            <button class="cc-btn cc-primary" data-autofocus onClick={() => h.action('retry')}>
              {game.mission?.checkpoint ? 'Retry checkpoint' : 'Retry job'}
            </button>
            <button class="cc-btn" onClick={() => h.action('abort')}>
              Leave job
            </button>
          </div>
        </Frame>
      )
    default:
      return (
        <Frame h={h} title="Paused" eyebrow={district(game.pose)} back={false}>
          <Ticket
            label={game.mission ? 'Current job' : 'Free drive'}
            title={game.mission?.job.name || h.road}
            note={ticketNote(game)}
            value={money(game.progress.cash)}
          />
          <nav class="cc-pause-nav" aria-label="Pause menu">
            <button class="cc-btn cc-primary" data-autofocus onClick={() => h.action('resume')}>
              Resume
            </button>
            {links.map(([cmd, label]) => (
              <Action key={cmd} h={h} cmd={cmd} label={label} />
            ))}
            <Action h={h} cmd="title" label="Title screen" confirm="Leave game?" style="cc-danger" />
          </nav>
        </Frame>
      )
  }
}
