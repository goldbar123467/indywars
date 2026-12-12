import { AudioListener, PositionalAudio, type Camera } from 'three/webgpu'
import type { Settings } from '../core/save'
import type { Sound, EventsBus } from '../core/events'
import type { Car } from '../physics/car'

export const stations = [
  {
    id: 'WRPL',
    name: 'WRPL 88.3',
    host: 'Bea',
    style: 'Broad Ripple indie',
    bpm: 108,
    key: 50,
    changes: [0, 7, 9, 5],
    line: 'Missed connection on the Monon. You had the blue bike. I still have your front wheel.',
  },
  {
    id: 'WREV',
    name: 'WREV 101.7',
    host: 'Mags',
    style: 'Garage rock',
    bpm: 146,
    key: 40,
    changes: [0, 3, 5, 10],
    line: 'Northbound Meridian takes the lead. The left lane has officially retired.',
  },
  {
    id: 'WFLD',
    name: 'WFLD 96.9',
    host: 'Sonny',
    style: 'Country soul',
    bpm: 92,
    key: 43,
    changes: [0, 5, 0, 7],
    line: 'We counted thirty road closures this morning. The thirty-first one cut us off.',
  },
  {
    id: 'WLOP',
    name: 'WLOP 93.1',
    host: 'Loop Long',
    style: 'House',
    bpm: 124,
    key: 45,
    changes: [0, 0, 8, 10],
    line: 'Clock in on the one. Clock out when the bakery opens.',
  },
  {
    id: 'WBRK',
    name: 'WBRK 105.5',
    host: 'Cass',
    style: 'Instrumental hip-hop',
    bpm: 84,
    key: 48,
    changes: [0, 5, 3, 7],
    line: 'Two courts open at the park. One hoop has a net. Choose your team accordingly.',
  },
]
const ads = [
  'Pork Authority • Our tenderloins hang over both sides of the plate. Wide load permit included.',
  'Switchyard Savings • Ask about our fixed rate. The doors open again on Tuesday.',
  'Pie Squared • Four corners. Everybody gets the good slice.',
  'Hoosier Detail & Respray • We can match any color except construction orange. That one is booked.',
]
const radioRoot = (import.meta.env.VITE_ASSET_BASE || '').replace(/\/$/, '') + '/audio/radio/'
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12)
function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function gain(context: AudioContext, to: AudioNode, amount = 0) {
  const node = context.createGain()
  node.gain.value = amount
  node.connect(to)
  return node
}
function glide(param: AudioParam, value: number, time: number, settle = 0.042) {
  param.setTargetAtTime(value, time, settle)
}

function createMixer(events: EventsBus) {
  const listener = new AudioListener(),
    ctx = listener.context
  listener.setMasterVolume(0)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -9
  limiter.ratio.value = 9
  listener.setFilter(limiter)
  const output = listener.getInput()
  const fx = gain(ctx, output),
    radio = gain(ctx, output)
  const white = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const samples = white.getChannelData(0)
  const noiseRand = randomSequence(43173)
  for (let i = 0; i < samples.length; i++) samples[i] = noiseRand() * 2 - 1

  function note(
    to: AudioNode,
    time: number,
    hz: number,
    duration: number,
    level: number,
    type: OscillatorType = 'sine',
    end = hz,
  ) {
    const osc = ctx.createOscillator(),
      envelope = gain(ctx, to)
    osc.type = type
    osc.frequency.setValueAtTime(hz, time)
    osc.frequency.exponentialRampToValueAtTime(end, time + duration * 0.67)
    envelope.gain.setValueAtTime(0, time)
    envelope.gain.linearRampToValueAtTime(level, time + Math.min(0.009, duration * 0.25))
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    osc.connect(envelope)
    osc.start(time)
    osc.stop(time + duration + 0.02)
  }
  function noise(
    to: AudioNode,
    hz: number,
    type: BiquadFilterType = 'bandpass',
    time = ctx.currentTime,
    duration = 0,
    level = 0,
  ) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      envelope = gain(ctx, to)
    filter.type = type
    filter.frequency.value = hz
    source.buffer = white
    source.loop = true
    source.connect(filter).connect(envelope)
    source.start(time, noiseRand() * 2.9)
    if (duration) {
      envelope.gain.setValueAtTime(0, time)
      envelope.gain.linearRampToValueAtTime(level, time + 0.008)
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)
      source.stop(time + duration + 0.02)
    }
    return envelope.gain
  }
  function voice(to: AudioNode, type: OscillatorType, hz: number, level = 0) {
    const osc = ctx.createOscillator(),
      amp = gain(ctx, to, level)
    osc.type = type
    osc.frequency.value = hz
    osc.connect(amp)
    osc.start()
    return { hz: osc.frequency, level: amp.gain }
  }
  function cue(sound: Sound) {
    const t = ctx.currentTime
    switch (sound) {
      case 'reward':
      case 'collect':
        ;(sound === 'reward' ? [62, 66, 69, 74] : [76, 83]).forEach((n, i) =>
          note(fx, t + i * 0.081, pitch(n), 0.44, 0.23, 'triangle'),
        )
        break
      case 'door':
        noise(fx, 440, 'lowpass', t, 0.32, 0.69)
        note(fx, t + 0.038, 135, 0.21, 0.29, 'sine', 48)
        break
      case 'jump':
        noise(fx, 1450, 'bandpass', t, 0.24, 0.15)
        break
      case 'hit':
        noise(fx, 1430, 'lowpass', t, 0.32, 0.95)
        note(fx, t, 164, 0.42, 0.47, 'triangle', 36)
        break
      case 'slide':
        noise(fx, 2120, 'bandpass', t, 0.34, 0.23)
        break
      case 'siren':
        note(fx, t, 545, 0.29, 0.09, 'triangle', 1050)
        break
      case 'horn':
        for (const hz of [372, 466]) note(fx, t, hz, 0.32, 0.138, 'square')
        break
      case 'bad':
        note(fx, t, 244, 0.38, 0.15, 'triangle', 87)
        break
      case 'click':
        note(fx, t, 889, 0.063, 0.11, 'sine', 636)
        break
      case 'splash':
        noise(fx, 2460, 'bandpass', t, 0.85, 0.41)
        break
      case 'swing':
        noise(fx, 762, 'bandpass', t, 0.17, 0.2)
        break
      case 'step':
        noise(fx, 670 + noiseRand() * 350, 'lowpass', t, 0.136, 0.49)
        note(fx, t, 104, 0.084, 0.073, 'sine', 72)
        break
      case 'thunder':
        for (let i = 0; i < 4; i++) {
          noise(fx, 470 - i * 90, 'lowpass', t + i * 0.173, 1.6 + i * 0.46, 0.8 - i * 0.1)
          note(fx, t + i * 0.183, 65 - i * 6, 1.5, 0.168, 'sine', 33)
        }
        break
    }
  }
  const motor = ctx.createGain()
  const emitter = new PositionalAudio(listener).setNodeSource(motor).setRefDistance(8)
  motor.gain.value = 0
  const exhaust = ctx.createBiquadFilter()
  exhaust.type = 'lowpass'
  exhaust.frequency.value = 495
  exhaust.connect(motor)
  const crank = voice(exhaust, 'triangle', 34, 0.58),
    intake = voice(exhaust, 'sawtooth', 68, 0.23)
  const growl = voice(exhaust, 'triangle', 109, 0.17),
    idle = voice(exhaust, 'sine', 25, 0.19)
  const road = noise(motor, 570, 'lowpass'),
    slide = noise(motor, 1720)
  const squeal = voice(motor, 'triangle', 1150)
  const siren = voice(fx, 'triangle', 706),
    echo = voice(fx, 'sine', 650)
  const rain = noise(fx, 1730),
    wind = noise(fx, 480, 'lowpass'),
    street = noise(fx, 275)
  const horn = [voice(fx, 'square', 372), voice(fx, 'square', 466)]
  const synth = gain(ctx, radio, 1)
  const musicFilter = ctx.createBiquadFilter()
  musicFilter.frequency.value = 4800
  musicFilter.connect(synth)
  const space = ctx.createDelay()
  space.delayTime.value = 0.284
  const send = gain(ctx, synth, 0.182)
  musicFilter.connect(space).connect(send)
  let random = randomSequence(1),
    step = 0,
    next = 0
  // Two bars of look-ahead are unnecessary. A short audio-clock horizon keeps station changes responsive.
  function beat(station: number, time: number) {
    const { key, changes, bpm } = stations[station - 1]
    const tick = 30 / bpm,
      bar = Math.floor(step / 8),
      beat = step % 8
    const root = key + changes[bar % changes.length]
    const rock = station === 2,
      house = station === 4,
      soul = station === 3,
      hop = station === 5
    const swing = (soul ? 0.23 : hop ? 0.146 : 0) * (beat % 2) * tick
    const t = time + swing,
      minor = rock || house || hop || (station === 1 && bar % 4 === 2)
    const third = minor ? 3 : 4
    if (
      beat === 0 ||
      (house && beat % 2 === 0) ||
      (rock && [3, 4, 5].includes(beat)) ||
      (!house && beat === (hop ? 5 : 4))
    ) {
      note(synth, t, 132, 0.205, 0.52, 'sine', 48)
    }
    if (beat % 4 === 2) {
      noise(synth, 1950, 'bandpass', t, 0.185, 0.279)
      note(synth, t, 193, 0.137, 0.136, 'triangle', 122)
    }
    if (!soul || beat % 2 === 1)
      noise(synth, 7200, 'highpass', t, house && beat % 2 ? 0.174 : 0.048, 0.064 + random() * 0.062)
    if (beat === 7 && bar % 4 === 3)
      noise(synth, tick * 10490, 'highpass', t + tick * 0.56, 0.067, 0.085)
    if (beat % 2 === 0 || rock || house) {
      const offset = beat === 6 && bar % 2 ? 7 : house && beat % 2 ? 12 : 0
      note(synth, t, pitch(root - 12 + offset), tick * (rock || house ? 0.91 : 1.59), 0.32, 'triangle')
    }
    if (beat === 0 || beat === (house ? 3 : 5) || (rock && beat % 2 === 0)) {
      for (const n of rock ? [0, 7, 12] : [0, third, 7, minor ? 10 : 12]) {
        note(
          musicFilter,
          t,
          pitch(root + n),
          tick * (rock ? 1.3 : house ? 2.5 : 4.9),
          rock ? 0.073 : 0.101,
          rock ? 'sawtooth' : 'triangle',
        )
      }
    }
    if (random() < (house ? 0.48 : hop ? 0.24 : 0.59)) {
      const arpeggio = [0, third, 7, 12, 7, third, 14, 7]
      const n = arpeggio[(beat + (bar % 2) * 2 + Math.floor(random() * 2)) % 8]
      note(
        musicFilter,
        t,
        pitch(root + 12 + n),
        tick * (soul ? 2.68 : 1.46),
        0.118,
        house ? 'sine' : 'triangle',
      )
    }
    step++
    next += tick
  }

  // A dropped-in playlist streams through the same radio gain. The sequencer covers
  // empty playlists, failed media and the gap while the first track buffers.
  const audio = new Audio()
  audio.crossOrigin = 'anonymous'
  audio.preload = 'auto'
  const music = ctx.createMediaElementSource(audio)
  music.connect(radio)
  let selected = 0,
    files: string[] = [],
    index = 0,
    streaming = false,
    breakAt = 0,
    breakIndex = 0,
    muted = false
  let lastDialogue = -Infinity,
    version = 0
  events.on('dialogue', () => {
    lastDialogue = ctx.currentTime
  })
  function playTrack() {
    if (!files.length || !selected || muted) return
    const request = version
    const file = files[index]
    if (audio.src !== file) audio.src = file
    audio
      .play()
      .then(() => {
        if (version === request) streaming = true
      })
      .catch(() => {
        if (request === version) {
          streaming = false
          files = []
        }
      })
  }
  audio.addEventListener('ended', () => {
    if (!files.length) return
    index = (index + 1) % files.length
    streaming = false
    playTrack()
  })
  audio.addEventListener('waiting', () => {
    streaming = false
  })
  audio.addEventListener('playing', () => {
    streaming = selected > 0
  })
  audio.addEventListener('error', () => {
    streaming = false
  })
  function tune(choice: number) {
    selected = choice
    version++
    audio.pause()
    streaming = false
    files = []
    step = index = breakIndex = 0
    next = ctx.currentTime + 0.02
    breakAt = next + 5
    if (!choice) return
    const request = version
    random = randomSequence(1996 + choice)
    const url = new URL(radioRoot + stations[choice - 1].id + '/playlist.json', location.href)
    fetch(url)
      .then(async (response) => {
        if (!response.ok) return
        const data = await response.json()
        const list: unknown = Array.isArray(data) ? data : data?.tracks
        if (request !== version || !Array.isArray(list)) return
        files = list.flatMap((entry) => {
          const file = typeof entry === 'string' ? entry : entry?.file
          if (typeof file !== 'string' || !file.trim()) return []
          const track = new URL(file, url)
          return track.origin === url.origin && track.pathname.startsWith(new URL('.', url).pathname)
            ? [track.href]
            : []
        })
        playTrack()
      })
      .catch(() => {
        /* An unavailable local playlist keeps the procedural station playing. */
      })
  }
  function tick(
    car: Car,
    onFoot: boolean,
    station: number,
    sirenLevel: number,
    weather: string,
    paused: boolean,
    settings: Settings,
    liveBroadcasts = false,
  ) {
    const t = ctx.currentTime
    const wet = weather === 'rain' || weather === 'thunderstorm'
    const speed = clamp(Math.abs(car.speed) / 42),
      slip = onFoot ? 0 : clamp((car.slip - 1) / 6 + (car.handbrake ? speed : 0))
    const rpm = car.rpm,
      load = clamp((rpm - 930) / 5140)
    const frequency =
      (rpm / 60) * (car.model === 'racer' ? 3.5 : car.model === 'truck' || car.model === 'bus' ? 1.4 : 2)
    listener.setMasterVolume(paused ? 0 : settings.master)
    glide(fx.gain, settings.effects, t)
    emitter.position.set(car.pose.x, 0.63 + car.elevation, car.pose.z)
    emitter.updateMatrixWorld(true)
    glide(motor.gain, (car.hp <= 0 ? 0 : onFoot ? 0.132 : 0.36 + 0.39 * load) * settings.engine, t)
    glide(exhaust.frequency, 320 + load * 1220, t)
    glide(crank.hz, frequency, t)
    glide(intake.hz, frequency * 2.012, t)
    glide(growl.hz, frequency * 3.03, t)
    glide(idle.hz, frequency * 0.497, t)
    glide(road, speed * (wet ? 0.57 : 0.27), t)
    glide(slide, slip * 0.39, t)
    glide(squeal.level, slip * 0.063, t)
    glide(squeal.hz, 846 + speed * 485 + 31 * Math.sin(t * 29), t)
    for (const voice of horn) glide(voice.level, car.horn > 0 ? 0.074 : 0, t, 0.012)
    const wail = 658 + 243 * Math.sin(t * 3.89)
    glide(siren.hz, wail, t)
    glide(echo.hz, wail * 1.51, t)
    glide(siren.level, sirenLevel * 0.181, t)
    glide(echo.level, sirenLevel * 0.041, t)
    glide(rain, wet ? (onFoot ? 0.16 : 0.082) : 0, t, 0.38)
    glide(wind, weather === 'thunderstorm' ? 0.31 : weather === 'snow' ? 0.176 : 0.052, t, 0.42)
    glide(street, onFoot ? 0.081 : 0.027, t)
    const choice = onFoot || !stations[station - 1] ? 0 : station
    if (selected !== choice) tune(choice)
    if (paused !== muted) {
      muted = paused
      if (muted) audio.pause()
      else playTrack()
    }
    glide(radio.gain, selected ? settings.radio * (t - lastDialogue < 3 ? 0.63 : 1) : 0, t)
    glide(synth.gain, streaming ? 0 : 1, t)
    if (paused || !selected) return
    if (settings.subtitles && !liveBroadcasts && t > breakAt && t - lastDialogue > 8) {
      const channel = stations[selected - 1]
      events.emit(
        'dialogue',
        breakIndex % 2
          ? ads[(Math.floor(breakIndex / 2) + selected) % ads.length]
          : channel.host + '  /  ' + channel.line,
      )
      breakAt = t + 49
      breakIndex++
    }
    if (!streaming) {
      if (next < t - 0.04) next = t + 0.016
      while (next < t + 0.25) beat(selected, next)
    }
  }
  return { listener, tick, cue }
}

export class Soundtrack {
  private mix?: ReturnType<typeof createMixer>
  private camera?: Camera
  constructor(private readonly events: EventsBus) {
    events.on('sound', (name) => this.mix?.cue(name))
    window.addEventListener('thunder', () => this.mix?.cue('thunder'))
  }
  attach(camera: Camera) {
    this.camera = camera
    if (this.mix) camera.add(this.mix.listener)
  }
  unlock() {
    if (!this.mix) {
      this.mix = createMixer(this.events)
      this.camera?.add(this.mix.listener)
    }
    const context = this.mix.listener.context
    if (context.state === 'suspended') void context.resume()
  }
  tick(...args: Parameters<ReturnType<typeof createMixer>['tick']>) {
    this.mix?.tick(...args)
  }
}
