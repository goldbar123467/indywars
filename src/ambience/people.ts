import { places } from '../gameplay/locations'
import { clamp, gain, smooth, stereo, type Frame, type Mix } from './mix'

// Pluck a string a quarter of the way along its length, with some pick noise.
// Averaging the two feedback taps gives a period of 99.5 samples.
function stringBuffer({ ctx, random }: Mix) {
  const buffer = ctx.createBuffer(1, 32000, 20000)
  const pcm = buffer.getChannelData(0)
  let mean = 0
  for (let i = 0; i < 100; i++) {
    const bend = i < 25 ? i / 25 : (100 - i) / 75
    pcm[i] = 1.2 * (bend - 0.5) + 0.32 * (random() * 2 - 1)
    mean += pcm[i] / 100
  }
  for (let i = 0; i < 100; i++) pcm[i] -= mean
  for (let i = 100; i < pcm.length; i++) pcm[i] = 0.494 * (pcm[i - 100] + pcm[i - 99])
  return buffer
}

const spots = [
  { x: 7.5, z: 87, key: 0, beat: 0.32, daytime: true }, // South Meridian, facing the Circle
  { x: places.mass[0] + 6, z: places.mass[1] + 6, key: 5, beat: 0.255 },
  { x: places.steps[0] - 8, z: places.steps[1], key: 2, beat: 0.37 },
]
const chords = [
  [48, 55, 62, 64],
  [45, 52, 60, 67],
  [41, 53, 60, 64],
  [43, 50, 59, 62],
]
const picking = [0, 2, 1, 3, 0, 1, 2, 1, 0, 1, 3, 2, 1, 2, 3, 2]

function busker(mix: Mix) {
  const { ctx, street, random } = mix
  const pan = stereo(street)
  const output = gain(pan)
  const string = stringBuffer(mix)
  let next = 0,
    step = 0

  function pluck(note: number, t: number, accent: number) {
    const source = ctx.createBufferSource()
    source.buffer = string
    source.playbackRate.value = (440 * 2 ** ((note - 69) / 12)) / (string.sampleRate / 99.5)
    const amp = gain(output)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(accent, t + 0.006)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
    source.connect(amp)
    source.start(t)
    source.stop(t + 1.41)
  }

  return ({ x, z, now, room, wet, daylight, pan: bearing }: Frame) => {
    if (!room && !wet) {
      for (const { x: px, z: pz, key, beat, daytime } of spots) {
        const distance = Math.hypot(px - x, pz - z)
        if (distance > 52 || (daytime && daylight <= 0)) continue
        const level = (1 - distance / 52) / (1 + distance / 14)
        smooth(output.gain, level * (daytime ? daylight : 1), now, 0.18)
        smooth(pan.pan, bearing(px, pz), now)
        // Keep a short horizon and never replay a backlog after a pause.
        if (next < now) next = now + 0.01
        if (next < now + 0.12) {
          const notes = chords[Math.floor(step / 8) % chords.length]
          const t = next + (step % 2) * beat * 0.1 + random() * 0.016
          if (step % 8 !== 7 || random() < 0.45)
            pluck(notes[picking[step % picking.length]] + key, t, step % 4 ? 0.055 : 0.078)
          if (step % 8 === 0 && random() < 0.55) pluck(notes[3] + key, t + 0.037, 0.042)
          step++
          next += beat
        }
        return
      }
    }
    smooth(output.gain, 0, now, 0.12)
  }
}

// Two overlapping strands of indistinct voices. Filter a mix of breath and
// vocal-fold buzz through shifting vowel resonances, without intelligible words.
function murmur({ ctx, voices, random, noise }: Mix, high: boolean) {
  const pan = stereo(voices)
  const level = gain(pan)
  let next = 0
  return (now: number, weight: number, direction: number) => {
    smooth(level.gain, clamp(weight), now, 0.16)
    if (weight <= 0) return
    smooth(pan.pan, direction, now, 0.1)
    if (now < next) return
    const voice = ctx.createOscillator()
    voice.type = 'sawtooth'
    const breath = ctx.createBufferSource()
    breath.buffer = noise
    const envelope = gain(level)
    const low = ctx.createBiquadFilter(),
      highMid = ctx.createBiquadFilter()
    const source = gain(low, 1)
    source.connect(highMid)
    voice.connect(gain(source, 0.52))
    breath.connect(source)
    low.type = highMid.type = 'bandpass'
    low.Q.value = 2.6
    highMid.Q.value = 3.8
    low.connect(envelope)
    highMid.connect(gain(envelope, 0.48))
    const pitch = (high ? 168 : 104) + random() * 42
    const start = now + random() * 0.16
    voice.frequency.value = pitch
    highMid.frequency.value = 1500
    envelope.gain.setValueAtTime(0, start)
    let t = start
    for (let n = 3 + Math.floor(random() * 4); n > 0; n--) {
      const duration = 0.115 + random() * 0.115
      voice.frequency.setTargetAtTime(pitch * (n === 1 ? 0.9 : 0.96 + random() * 0.28), t, 0.04)
      low.frequency.setTargetAtTime(340 + random() * 380, t, 0.024)
      highMid.frequency.setTargetAtTime(950 + random() * 1050, t, 0.024)
      envelope.gain.linearRampToValueAtTime(0.047 + random() * 0.037, t + 0.04)
      t += duration
      envelope.gain.linearRampToValueAtTime(n === 1 ? 0 : random() * 0.022, t)
    }
    voice.start(start)
    breath.start(start, random() * 0.55)
    voice.stop(t)
    breath.stop(t)
    next = t + 0.18 + random() * 1.15
  }
}

export function people(mix: Mix) {
  const play = busker(mix)
  const lower = murmur(mix, false),
    higher = murmur(mix, true)
  return (frame: Frame) => {
    play(frame)
    const { now, room, pan, x, z } = frame
    if (room) {
      const patrons = room === 'diner' ? 0.66 : room === 'market' ? 0.36 : 0
      lower(now, patrons, -0.53)
      higher(now, patrons * 0.75, 0.39)
      return
    }
    let low = 0,
      high = 0,
      lowPan = 0,
      highPan = 0
    for (const { p, state, offset } of mix.game.pop.people) {
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2
      if (d2 > 32 ** 2) continue
      const active = state === 'talk' || state === 'phone'
      if (!active && state !== 'walk' && state !== 'wave' && state !== 'dance') continue
      const weight = ((active ? 0.98 : 0.23) * (1 - Math.sqrt(d2) / 32)) / (1 + d2 / 140)
      const bearing = pan(p.x, p.z)
      // Use the pedestrian's stable offset so camera motion can't swap voices.
      if (offset < 0.5) {
        low += weight
        lowPan += bearing * weight
      } else {
        high += weight
        highPan += bearing * weight
      }
    }
    lower(now, low, low ? lowPan / low : 0)
    higher(now, high, high ? highPan / high : 0)
  }
}
