import { AudioListener, type Camera } from 'three/webgpu'

// Original electric-piano loop, scheduled against the game's audio clock.
const voicings = [
  [38, 53, 57, 60, 64],
  [43, 53, 59, 62, 69],
  [36, 52, 55, 59, 62],
  [33, 52, 55, 60, 64],
]
const melody = [76, 0, 72, 74, 0, 71, 69, 0, 67, 71, 0, 74, 72, 0, 69, 64]

function key(bus: GainNode, at: number, note: number, length: number, gain: number) {
  const ctx = bus.context
  const oscillator = ctx.createOscillator()
  const envelope = ctx.createGain()
  oscillator.type = note < 48 ? 'triangle' : 'sine'
  oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12)
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(gain, at + 0.018)
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length)
  oscillator.connect(envelope).connect(bus)
  oscillator.start(at)
  oscillator.stop(at + length + 0.02)
}

export class Stereo {
  playing = false
  private output?: GainNode
  private step = 0
  private next = 0

  stop() {
    this.playing = false
    if (!this.output) return
    const bus = this.output
    bus.gain.setTargetAtTime(0, bus.context.currentTime, 0.025)
    window.setTimeout(() => bus.disconnect(), 180)
    this.output = undefined
  }

  sync(camera: Camera, volume: number) {
    if (!this.playing) return this.stop()
    if (!this.output) {
      const listener = camera.children.find((child) => child instanceof AudioListener)
      if (!(listener instanceof AudioListener)) return
      this.output = listener.context.createGain()
      this.output.gain.value = 0
      this.output.connect(listener.getInput())
      this.step = this.next = 0
    }
    const bus = this.output
    const now = bus.context.currentTime
    bus.gain.setTargetAtTime(volume, now, 0.06)
    this.next = Math.max(now, this.next)
    while (this.next < now + 0.16) {
      const chord = voicings[Math.floor(this.step / 8)]
      const beat = this.step % 8
      if (beat === 0 || beat === 5) {
        key(bus, this.next, chord[0] + (beat ? 7 : 0), 1.45, 0.21)
        chord.slice(1).forEach((note, i) => key(bus, this.next + i * 0.017, note, 2.4, 0.082))
      }
      if (beat % 2 === 0 && melody[this.step / 2]) {
        key(bus, this.next + 0.04, melody[this.step / 2], 1.28, 0.11)
      }
      this.next += (beat % 2 ? 0.44 : 0.56) * (60 / 82)
      this.step = (this.step + 1) % 32
    }
  }
}
