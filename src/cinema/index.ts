import * as T from 'three/webgpu'
import type { Game } from '../gameplay/game'
import { STEP } from '../physics/car'
import type { View } from '../render/view'
import type { Assets } from '../world/assets'
import { perform } from './blocking'
import { Cast } from './cast'
import { sequences, type Cue, type Sequence } from './direction'
import envelopes from './envelopes.json'
import { frame } from './lens'
import { stageScene } from './stage'
import type { Beat, Stage } from './types'

const voices: Record<string, string> = envelopes

// Offline RMS levels, one hexadecimal digit per 40 ms of recorded dialogue.
function speech(id: string, seconds: number) {
  const track = voices[id]
  const t = seconds * 25
  const i = Math.floor(t)
  if (!track || i < 0 || i + 1 >= track.length) return 0
  return T.MathUtils.lerp(parseInt(track[i], 16), parseInt(track[i + 1], 16), t - i) / 15
}

function compose(cue: Cue, seconds: number, side: number, reduced: boolean): Beat {
  const progress = seconds / cue.seconds
  const insert = !reduced && cue.seconds >= 3.6 ? cue.then : undefined
  const cut = insert ? 0.61 : 1
  const reverse = progress >= cut && insert
  return {
    shot: reverse || cue.shot,
    progress: reverse ? (progress - cut) / (1 - cut) : progress / cut,
    speaker: cue.actor,
    partner: cue.partner,
    side,
    drop: cue.motion === 'cower' ? T.MathUtils.smoothstep(seconds, 0, 0.22) * 0.58 : 0,
  }
}

type Take = {
  sequence: Sequence
  stage: Stage
  beat: Beat
  cue: Cue
  elapsed: number
  visual: number
}

export class Cinema {
  private readonly cast: Cast
  private readonly ensemble = new T.Group()
  private readonly position = new T.Vector3()
  private readonly rotation = new T.Quaternion()
  private fov?: number
  private current?: Take
  private mission: Game['mission'] = null

  constructor(
    private readonly view: View,
    assets: Assets,
    private readonly game: Game,
  ) {
    this.cast = new Cast(assets)
    this.ensemble.name = 'cinema'
  }

  get active(): boolean {
    return !!this.current
  }

  get line(): { id: string; text: string; speaker: string } | null {
    return this.current?.cue.caption ?? null
  }

  get lineElapsed(): number {
    return this.current ? this.current.elapsed - this.current.cue.start : 0
  }

  private end() {
    this.ensemble.removeFromParent()
    this.ensemble.clear()
    this.cast.reset()
    this.current = undefined
  }

  update(dt: number): void {
    // The gameplay rig damps FOV using its own previous output. Give it that
    // output back before every update, including the first frame after a skip.
    if (this.fov !== undefined) {
      const { camera } = this.view
      camera.position.copy(this.position)
      camera.quaternion.copy(this.rotation)
      camera.fov = this.fov
      camera.updateProjectionMatrix()
      this.fov = undefined
    }

    const { mission, car } = this.game
    if (this.mission !== mission) {
      if (this.current) this.end()
      this.mission = mission
      // Begin loading only the active job's cast while the player drives there.
      if (mission) {
        for (const scene of sequences) {
          if (scene.job === mission.job.id) this.cast.preload(scene.cast)
        }
      }
    }
    const step = mission?.step
    const id = step?.type === 'cutsceneShot' && !mission?.failed ? step.scene : undefined
    const elapsed = mission?.elapsed ?? 0
    const take = this.current
    if (take && (take.sequence.id !== id || elapsed < take.elapsed || elapsed >= take.sequence.end)) {
      this.end()
    }
    if (!id) return
    const sequence = this.current?.sequence ?? sequences.find((s) => s.id === id)
    if (!sequence || elapsed >= sequence.end) return
    const { pose, driving, pop } = this.game
    const stage =
      this.current?.stage ??
      stageScene(pose, car.pose, driving, pop, sequence.cast.length, sequence.side, car.model)
    if (!this.current) this.view.scene.add(this.ensemble)
    const index = sequence.lines.findIndex((line) => elapsed < line.end)
    const cue = sequence.lines[index]
    const previous = sequence.lines[index - 1] ?? cue
    // Fill frames between 60 Hz ticks without predicting a line change.
    const visual = this.current
      ? T.MathUtils.clamp(this.current.visual + dt, elapsed - STEP, elapsed)
      : elapsed
    const seconds = Math.max(0, visual - cue.start)
    const beat = compose(cue, seconds, sequence.side, this.view.state.reduceMotion)
    this.current = { sequence, stage, cue, beat, elapsed, visual }
    const performance = {
      cast: this.cast,
      stage,
      scene: sequence,
      cue,
      previous,
      car: car.pose,
      seconds,
      emphasis: speech(cue.caption.id, elapsed - cue.start),
      dt,
    }
    let missing = false
    for (const [i, name] of sequence.cast.entries()) {
      const actor = this.cast.take(name)
      if (!actor) {
        if (i === beat.speaker || i === beat.partner) missing = true
        continue
      }
      if (actor.parent !== this.ensemble) this.ensemble.add(actor)
      perform(actor, i, performance)
    }

    // If the network is late, hold on a listening character until the speaker
    // arrives. No waiting, extra mission clock or voice replay is needed.
    if (missing) {
      const dez = sequence.cast.indexOf('dez')
      beat.shot = 'single'
      beat.speaker = dez
      beat.partner = cue.actor === dez ? cue.partner : cue.actor
      beat.drop = 0
    }
  }

  camera(): void {
    if (!this.current || this.view.state.photo) return
    const { camera, state } = this.view
    if (this.fov === undefined) {
      this.position.copy(camera.position)
      this.rotation.copy(camera.quaternion)
      this.fov = camera.fov
    }
    frame(camera, this.current.stage, this.current.beat, state.reduceMotion)
  }
}
