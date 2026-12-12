import { AudioContext as ThreeAudioContext, MathUtils } from 'three/webgpu'
import type { Settings } from '../core/save'
import type { Game } from '../gameplay/game'
import type { View } from '../render/view'
import { rng } from '../world/graph'
import { clamp, gain, panning, smooth, type Frame } from './mix'
import { parks } from './parks'
import { people } from './people'
import { spaces } from './spaces'
import { traffic } from './traffic'

function createMix(ctx: AudioContext, game: Game, view: View) {
  const random = rng(46204)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
  const output = gain(ctx.destination)
  const duck = gain(output, 1)
  const exterior = ctx.createBiquadFilter()
  exterior.Q.value = -3
  exterior.connect(duck)
  const street = gain(exterior),
    inside = gain(duck),
    voices = gain(duck)
  const mix = { ctx, random, noise, game, street, inside, voices }
  const layers = [traffic(mix), people(mix), parks(mix), spaces(mix, exterior)]
  let dialogueUntil = 0
  game.events.on('dialogue', () => {
    dialogueUntil = ctx.currentTime + 4
  })

  let volume = 0,
    elapsed = 0
  function tick(dt: number, settings: Settings, paused: boolean, room: string) {
    const now = ctx.currentTime
    const level = paused ? 0 : clamp(settings.master) * clamp(settings.effects)
    const changed = level !== volume
    if (changed) {
      volume = level
      output.gain.cancelScheduledValues(now)
      smooth(output.gain, level, now, level ? 0.035 : 0.004)
      if (!level) output.gain.setValueAtTime(0, now + 0.03)
    }
    if (!level || ctx.state !== 'running') return
    // The audio clock handles note timing. Poll moving sources at most 20 times a second.
    elapsed += dt
    if (elapsed < 0.05 && !changed) return
    const { x, z } = game.pose
    const { weather, hour } = view.state
    const right = view.camera.matrixWorld.elements
    const onFoot = !game.driving
    const frame: Frame = {
      now,
      dt: Math.min(elapsed, 0.15),
      x,
      z,
      room,
      settings,
      onFoot,
      pan: panning(x, z, right[0], right[2]),
      wet: weather === 'rain' || weather === 'thunderstorm',
      daylight: MathUtils.smoothstep(Math.sin(((hour - 6) * Math.PI) / 12), -0.146, 0.132),
    }
    elapsed = 0
    // Leave the caption channel to gameplay. Protect dialogue even with captions off.
    const step = game.mission?.step?.type
    const speaking =
      now < dialogueUntil ||
      step === 'cutsceneShot' ||
      step === 'dialogue' ||
      (game.driving && settings.radio > 0 && !!game.universe.line)
    smooth(duck.gain, speaking ? 0.32 : 1, now, speaking ? 0.036 : 0.32)
    smooth(street.gain, room ? 0.1 : onFoot ? 1 : 0.33, now, 0.11)
    smooth(
      exterior.frequency,
      room ? 540 : onFoot ? Math.min(14000, ctx.sampleRate * 0.48) : 1650,
      now,
      0.09,
    )
    smooth(inside.gain, room ? 1 : 0, now, 0.055)
    smooth(voices.gain, speaking ? 0 : room || onFoot ? 1 : 0.17, now)
    for (const layer of layers) layer(frame)
  }
  return tick
}

export class Ambience {
  private mix?: ReturnType<typeof createMix>

  constructor(
    private readonly game: Game,
    private readonly view: View,
  ) {}

  unlock(): void {
    // The Three wrapper returns the native context already used by Soundtrack.
    const ctx = ThreeAudioContext.getContext() as AudioContext
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    this.mix ??= createMix(ctx, this.game, this.view)
  }

  tick(dt: number, settings: Settings, paused: boolean, room: string): void {
    this.mix?.(dt, settings, paused, room)
  }
}
