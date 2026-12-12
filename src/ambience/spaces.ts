import { places } from '../gameplay/locations'
import { clamp, gain, smooth, stereo, type Frame, type Mix } from './mix'

const chords = [
  [50, 57, 65, 72],
  [43, 59, 64, 69],
  [48, 55, 64, 71],
  [45, 55, 60, 67],
]
const timing = [
  [0, 0.39, 0.42, 0.97],
  [0, 0.22, 0.78, 0.81],
]

export function spaces({ ctx, inside, street, noise, random }: Mix, exterior: AudioNode) {
  const piano = ctx.createPeriodicWave(
    new Float32Array(6),
    new Float32Array([0, 1, 0.31, 0.11, 0.06, 0.025]),
  )
  function ring(
    to: AudioNode,
    t: number,
    hz: number,
    level: number,
    length: number,
    wave?: PeriodicWave,
  ) {
    const source = ctx.createOscillator()
    const amp = gain(to)
    if (wave) source.setPeriodicWave(wave)
    source.frequency.value = hz
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(level, t + 0.004)
    amp.gain.exponentialRampToValueAtTime(0.00001, t + length)
    source.connect(amp)
    source.start(t)
    source.stop(t + length)
  }

  function brush(to: AudioNode, t: number, hz: number, level: number, length: number) {
    const source = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    const amp = gain(to)
    band.type = 'bandpass'
    band.frequency.value = hz
    source.buffer = noise
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(level, t + length * 0.16)
    amp.gain.exponentialRampToValueAtTime(0.00001, t + length)
    source.connect(band).connect(amp)
    source.start(t, random() * (noise.duration - length))
    source.stop(t + length)
  }

  // Nearby building fronts return a faint, darker copy without a feedback loop.
  const bounce = ctx.createDelay(0.1)
  bounce.delayTime.value = 0.069
  const wall = ctx.createBiquadFilter()
  wall.frequency.value = 1750
  const reflection = gain(wall)
  street.connect(bounce).connect(reflection)
  wall.connect(exterior)
  const [railX, railZ] = places.rail
  let axle = 0
  function city({ now, x, z, pan, daylight }: Frame) {
    const center = clamp(1 - Math.hypot(x, z) / 1750)
    smooth(reflection.gain, center * 0.17, now, 0.35)
    // Distant wheelsets along the east-west tracks at Union Station.
    if (now < axle || Math.abs(x - railX) > 480 || Math.abs(z - railZ) > 200) return
    const phase = now % 83
    if (phase >= 36) return
    const trainX = railX + (phase - 18) * 19
    const distance = Math.hypot(x - trainX, z - railZ)
    const level = clamp(1 - distance / 240) ** 2 * (0.7 + daylight * 0.3)
    if (level <= 0) return
    axle = now + 0.59
    const rail = stereo(street, pan(trainX, railZ))
    brush(rail, now, 146, level * 0.22, 1.58)
    for (const offset of [0, 0.13]) {
      brush(rail, now + offset, 870, level * 0.066, 0.21)
      ring(rail, now + offset, 381 + random() * 13, level * 0.012, 0.36)
    }
  }

  const air = ctx.createBufferSource()
  const vent = ctx.createBiquadFilter()
  const fan = gain(stereo(inside, -0.28))
  air.buffer = noise
  air.loop = true
  air.playbackRate.value = 0.83
  vent.type = 'bandpass'
  air.connect(vent).connect(fan)
  air.start()

  let previous = '',
    next = 0,
    bar = 0
  function shop({ room, now }: Frame) {
    if (room !== previous) {
      previous = room
      next = now + 0.7 + random()
      if (!room) return
      const kitchen = room === 'diner',
        cooler = room === 'market'
      smooth(vent.frequency, kitchen ? 2950 : cooler ? 158 : 480, now)
      smooth(fan.gain, kitchen ? 0.023 : cooler ? 0.094 : 0.037, now)
      // Small brass bell on the door.
      const door = stereo(inside, 0.2)
      ring(door, now + 0.06, 1183, 0.038, 0.83)
      ring(door, now + 0.08, 1831, 0.016, 0.49)
    }
    if (!room || now + (room === 'records' ? 0.12 : 0) < next) return
    const spot = stereo(inside, room === 'records' ? 0.36 : random() * 1.3 - 0.65)
    if (room !== 'records') next = now + 2.7 + random() * 5.2
    if (room === 'diner') {
      const cup = 1290 + random() * 520
      for (const offset of [0, 0.08 + random() * 0.18]) {
        ring(spot, now + offset, cup, 0.019, 0.19)
        ring(spot, now + offset, cup * 1.67, 0.013, 0.11)
        brush(spot, now + offset, 730, 0.071, 0.12)
      }
    } else if (room === 'market') {
      brush(spot, now, 1900, 0.057, 0.66)
      ring(spot, now + 0.32, 1648, 0.015, 0.23)
      brush(spot, now + 0.44, 384, 0.083, 0.25)
    } else if (room === 'apparel') {
      brush(spot, now, 2380, 0.042, 0.87)
      for (const offset of [0.09, 0.17, 0.3]) {
        brush(spot, now + offset, 850, 0.084, 0.12)
        ring(spot, now + offset, 2310 + random() * 340, 0.007, 0.19)
      }
    } else if (room === 'records') {
      // A quiet electric piano from the listening booth, with occasional stylus ticks.
      const beat = Math.max(now, next)
      const offsets = timing[random() < 0.68 ? 0 : 1]
      const chord = chords[bar++ % chords.length]
      for (let i = 0; i < chord.length; i++) {
        const hz = 440 * 2 ** ((chord[i] - 69) / 12)
        ring(spot, beat + offsets[i], hz, i ? 0.017 : 0.027, 1.8, piano)
      }
      if (random() < 0.56) brush(spot, beat + random(), 2640, 0.025, 0.035)
      next = beat + 1.56
    }
  }
  return (frame: Frame) => {
    city(frame)
    shop(frame)
  }
}
