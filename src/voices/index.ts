import { AudioContext as ThreeAudioContext } from 'three/webgpu'

const voiceRoot = (import.meta.env.VITE_ASSET_BASE || '').replace(/\/$/, '') + '/voices/'

/** One dialogue channel. The caller supplies the final volume, including master gain. */
export class Voices {
  private context?: AudioContext
  private request?: AbortController
  private current?: { source: AudioBufferSourceNode; output: GainNode }

  unlock(): void {
    try {
      // Three returns the native context shared with Soundtrack. Its typings name the wrapper.
      this.context = ThreeAudioContext.getContext() as AudioContext
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch {
      // Gameplay and subtitles remain available without Web Audio.
    }
  }

  play(id: string, volume: number, elapsed = 0): void {
    this.stop()
    if (!this.context || !Number.isFinite(volume) || volume <= 0 || !/^[\w-]+$/.test(id)) return
    if (!Number.isFinite(elapsed) || elapsed < 0) return
    this.request = new AbortController()
    void this.load(id, this.context, Math.min(1, volume), elapsed, this.request.signal)
  }

  private async load(
    id: string,
    context: AudioContext,
    volume: number,
    elapsed: number,
    signal: AbortSignal,
  ): Promise<void> {
    try {
      const response = await fetch(voiceRoot + id + '.mp3', { signal })
      if (!response.ok) return
      const buffer = await context.decodeAudioData(await response.arrayBuffer())
      // Decoding can finish after a skip or a replacement line, even if fetch was aborted.
      if (signal.aborted || context.state !== 'running' || elapsed >= buffer.duration) return
      const source = context.createBufferSource()
      const output = context.createGain()
      output.gain.value = 0
      output.gain.setTargetAtTime(volume, context.currentTime, 0.002)
      output.connect(context.destination)
      source.buffer = buffer
      source.connect(output)
      source.onended = () => {
        source.disconnect()
        output.disconnect()
        if (this.current?.source === source) this.current = undefined
      }
      source.start(0, elapsed)
      this.current = { source, output }
    } catch {
      // Missing, interrupted and undecodable lines are silent.
    }
  }

  stop(): void {
    this.request?.abort()
    this.request = undefined
    if (this.current) {
      // A station change or skip can land mid-syllable. Avoid a hard cut.
      const { source, output } = this.current
      const now = output.context.currentTime
      output.gain.setTargetAtTime(0, now, 0.002)
      source.stop(now + 0.012)
      this.current = undefined
    }
  }
}
