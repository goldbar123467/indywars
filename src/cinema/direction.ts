import scenes from '../story/scenes.json'
import type { Shot } from './types'

type Action =
  | 'arrive'
  | 'broadcast'
  | 'inspect'
  | 'watch'
  | 'doubt'
  | 'flinch'
  | 'admit'
  | 'car'
  | 'depart'
  | 'join'
  | 'answer'
  | 'salute'

// A second setup on a line lets a reaction land under the speaker's audio.
// In a trio, specify the addressee independently of who talks next.
type Direction = { shot: Shot; to?: string; action?: Action; then?: Shot }
type Plan = {
  side: 1 | -1
  order?: string[]
  cues: (Shot | Direction)[]
}

const plans: Record<string, Plan> = {
  'scene-1': {
    side: 1,
    cues: [
      { shot: 'wide', action: 'arrive', then: 'pair' },
      'shoulder',
      { shot: 'single', action: 'car' },
      { shot: 'pair', action: 'inspect', then: 'single' },
      'shoulder',
      { shot: 'single', then: 'reaction' },
    ],
  },
  'scene-2': {
    side: -1,
    cues: [
      { shot: 'rise', action: 'watch' },
      'single',
      { shot: 'shoulder', then: 'reaction' },
      'pair',
      { shot: 'single', action: 'watch' },
      { shot: 'exit', action: 'depart' },
    ],
  },
  'scene-3': {
    side: 1,
    cues: [
      { shot: 'pair', action: 'inspect', then: 'reaction' },
      { shot: 'single', action: 'doubt' },
      'shoulder',
      'single',
      { shot: 'pair', then: 'single' },
      { shot: 'exit', action: 'depart' },
    ],
  },
  'scene-4': {
    side: -1,
    cues: [
      { shot: 'wide', action: 'arrive' },
      { shot: 'pair', action: 'inspect' },
      { shot: 'shoulder', then: 'reaction' },
      { shot: 'single', action: 'admit' },
      { shot: 'shoulder', action: 'inspect', then: 'pair' },
      'single',
    ],
  },
  'scene-5': {
    side: 1,
    order: ['victor', 'dez', 'mags'],
    cues: [
      { shot: 'rise', action: 'broadcast', to: 'dez' },
      { shot: 'shoulder', to: 'dez' },
      { shot: 'single', to: 'victor' },
      { shot: 'pair', action: 'car', to: 'dez' },
      { shot: 'single', to: 'dez', then: 'reaction' },
      { shot: 'pair', action: 'salute', to: 'victor' },
    ],
  },
  'scene-6': {
    side: 1,
    cues: [
      { shot: 'single', action: 'admit', then: 'reaction' },
      'shoulder',
      { shot: 'pair', action: 'admit' },
      'single',
      { shot: 'shoulder', then: 'reaction' },
      { shot: 'exit', action: 'watch' },
    ],
  },
  'scene-7': {
    side: -1,
    order: ['nell', 'dez', 'victor'],
    cues: [
      { shot: 'pair', action: 'car', to: 'dez' },
      { shot: 'single', action: 'inspect', to: 'nell' },
      { shot: 'wide', action: 'join', to: 'dez', then: 'single' },
      { shot: 'single', to: 'victor' },
      { shot: 'single', to: 'nell' },
      { shot: 'shoulder', to: 'victor' },
    ],
  },
  'scene-8': {
    side: -1,
    order: ['mags', 'dez', 'cass'],
    cues: [
      { shot: 'wide', action: 'broadcast', to: 'dez' },
      { shot: 'single', to: 'dez', then: 'reaction' },
      { shot: 'shoulder', to: 'cass' },
      { shot: 'pair', to: 'dez' },
      { shot: 'single', to: 'cass' },
      { shot: 'single', to: 'dez', then: 'exit' },
    ],
  },
  'scene-9': {
    side: 1,
    cues: [
      { shot: 'wide', action: 'arrive', then: 'pair' },
      { shot: 'single', action: 'inspect' },
      { shot: 'shoulder', action: 'inspect', then: 'reaction' },
      { shot: 'pair', action: 'flinch' },
      'single',
      { shot: 'exit', action: 'depart' },
    ],
  },
  'scene-10': {
    side: 1,
    order: ['kit', 'dez', 'victor'],
    cues: [
      { shot: 'pair', action: 'arrive', to: 'dez' },
      { shot: 'single', to: 'kit' },
      { shot: 'reaction', to: 'dez' },
      { shot: 'wide', action: 'join', to: 'dez', then: 'shoulder' },
      { shot: 'single', to: 'victor' },
      { shot: 'pair', action: 'inspect', to: 'dez' },
      { shot: 'wide', action: 'answer', to: 'kit' },
    ],
  },
  'scene-11': {
    side: -1,
    cues: [
      { shot: 'rise', action: 'arrive', then: 'pair' },
      'single',
      { shot: 'shoulder', action: 'watch' },
      { shot: 'pair', action: 'doubt' },
      { shot: 'single', then: 'reaction' },
      { shot: 'exit', action: 'depart' },
    ],
  },
  'scene-12': {
    side: 1,
    cues: [
      { shot: 'single', action: 'admit', then: 'reaction' },
      'shoulder',
      { shot: 'pair', action: 'car', then: 'single' },
      'shoulder',
      { shot: 'single', action: 'admit' },
      { shot: 'pair', then: 'single' },
    ],
  },
  'scene-13': {
    side: -1,
    order: ['bea', 'kit', 'dez'],
    cues: [
      { shot: 'wide', action: 'broadcast', to: 'kit', then: 'pair' },
      { shot: 'single', action: 'inspect', to: 'bea' },
      { shot: 'shoulder', action: 'broadcast', to: 'kit' },
      { shot: 'pair', action: 'admit', to: 'dez' },
      { shot: 'single', to: 'kit' },
      { shot: 'single', to: 'kit', then: 'exit' },
    ],
  },
  'scene-14': {
    side: -1,
    order: ['victor', 'dez', 'mags'],
    cues: [
      { shot: 'pair', to: 'dez' },
      { shot: 'shoulder', to: 'victor' },
      { shot: 'single', to: 'dez', then: 'reaction' },
      { shot: 'single', to: 'victor' },
      { shot: 'wide', action: 'join', to: 'dez', then: 'single' },
      { shot: 'rise', action: 'broadcast', to: 'dez' },
      { shot: 'single', action: 'broadcast', to: 'mags' },
    ],
  },
  'scene-15': {
    side: 1,
    cues: [
      { shot: 'rise', action: 'arrive', then: 'pair' },
      'shoulder',
      { shot: 'pair', then: 'reaction' },
      { shot: 'single', action: 'inspect' },
      'shoulder',
      { shot: 'single', then: 'reaction' },
      'exit',
    ],
  },
}

function direct(scene: (typeof scenes)[number]) {
  const plan = plans[scene.id]
  const side = plan?.side ?? 1
  const cast = [...new Set(['dez', ...scene.lines.map((line) => line.speaker)])]
  const order = plan?.order
  if (order) cast.sort((a, b) => order.indexOf(a) - order.indexOf(b))
  else if (side < 0) cast.reverse()
  const entrances = cast.map(() => 0)
  let end = 0
  const lines = scene.lines.map(({ text, speaker, motion }, i) => {
    const start = end
    const seconds = Math.max(2.5, 0.9 + text.split(/\s+/).length * 0.435)
    end += seconds
    const cue = plan?.cues[i] ?? (i === 0 ? 'wide' : 'pair')
    const { shot, action, to, then }: Direction = typeof cue === 'string' ? { shot: cue } : cue
    const actor = cast.indexOf(speaker)
    const other = to ? cast.indexOf(to) : cast.findIndex((id) => id !== speaker)
    if (action === 'join') entrances[actor] = start
    return {
      caption: { id: scene.id + '-' + i, speaker, text },
      motion,
      actor,
      partner: other < 0 ? actor : other,
      start,
      end,
      seconds,
      shot,
      action,
      then,
    }
  })
  return { id: scene.id, job: scene.job, cast, side, entrances, lines, end }
}

export type Sequence = ReturnType<typeof direct>
export type Cue = Sequence['lines'][number]
export const sequences = scenes.map(direct)
