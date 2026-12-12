import { clamp, gain, smooth, stereo, type Frame, type Mix } from './mix'

export function traffic({ ctx, street, noise, game, random }: Mix) {
  // One firing pulse train per vehicle. Uneven partials keep the exhaust audible on small speakers.
  const pulse = ctx.createPeriodicWave(
    new Float32Array(11),
    new Float32Array([0, 0.65, 1, 0.43, 0.24, 0.09, 0.23, 0.05, 0.12, 0.04, 0.06]),
  )
  const voices = Array.from({ length: 3 }, () => {
    const pan = stereo(street)
    const motor = ctx.createOscillator()
    const volume = gain(pan)
    motor.setPeriodicWave(pulse)
    motor.frequency.value = 60
    motor.connect(volume)
    motor.start()
    const tires = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    const roll = gain(pan)
    band.type = 'bandpass'
    band.Q.value = 0.75
    tires.buffer = noise
    tires.loop = true
    tires.connect(band).connect(roll)
    tires.start(0, random() * noise.duration)
    return { id: -1, distance: 0, speed: 0, pan, motor, volume, roll, band }
  })

  let nextBrake = 0,
    nextHorn = 0
  function accent(to: AudioNode, t: number, hz: number, level: number, horn: boolean) {
    const tone = ctx.createOscillator()
    const amp = gain(to)
    const end = t + (horn ? 0.2 : 0.35)
    if (horn) tone.setPeriodicWave(pulse)
    tone.frequency.setValueAtTime(hz, t)
    tone.frequency.exponentialRampToValueAtTime(hz * (horn ? 0.985 : 0.67), end)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(level, t + 0.027)
    amp.gain.setTargetAtTime(0, horn ? t + 0.13 : t + 0.055, horn ? 0.012 : 0.05)
    tone.connect(amp)
    tone.start(t)
    tone.stop(end)
  }

  // Hold the loudest sources across frames, so crossing vehicles don't trade pans or pitches.
  const nearby: { id: number; distance: number; level: number; priority: number }[] = []
  return ({ now, dt, x, z, pan, wet, settings, room }: Frame) => {
    const cars = game.pop.cars.rows
    nearby.length = 0
    for (const [id, car] of cars) {
      if (car.park || car.police) continue
      const distance = Math.hypot(car.p.x - x, car.p.z - z)
      if (distance >= 80) continue
      const level = (1 - distance / 80) / (1 + distance / 12)
      const priority =
        level * (0.43 + clamp(car.speed / 14)) * (voices.some((v) => v.id === id) ? 1.25 : 1)
      nearby.push({ id, distance, level, priority })
    }
    nearby.sort((a, b) => b.priority - a.priority)
    nearby.length = Math.min(voices.length, nearby.length)
    const available = voices.filter((v) => !nearby.some((n) => n.id === v.id))
    for (const { id, distance, level } of nearby) {
      const v = voices.find((v) => v.id === id) ?? available.pop()!
      const car = cars.get(id)!
      const { speed, choice, kind } = car
      const heavy = kind === 'truck' || kind === 'bus'
      const same = v.id === id
      const closing = same ? (v.distance - distance) / Math.max(dt, 0.01) : 0
      const doppler = 343 / (343 - Math.max(-48, Math.min(48, closing)))
      const load = clamp(choice / 2.4)
      const pace = clamp(speed / 18)
      const gear = 1 + 0.42 * Math.floor(speed / (heavy ? 7 : 10))
      const pitch = (heavy ? 28 : 35) + (id % 7) + (speed * 5) / gear + load * 6
      smooth(v.pan.pan, pan(car.p.x, car.p.z), now, 0.04)
      smooth(v.motor.frequency, pitch * doppler, now, 0.09)
      smooth(v.volume.gain, level * settings.engine * (0.019 + 0.014 * load + (heavy ? 0.009 : 0)), now)
      smooth(v.band.frequency, (420 + pace * (wet ? 1520 : 780)) * doppler, now)
      smooth(v.roll.gain, level * pace * (wet ? 0.049 : 0.035), now)

      if (same && !room && distance < 28) {
        if (now > nextBrake && speed > 4 && v.speed - speed > 4.8 * dt) {
          accent(v.pan, now, (980 + random() * 520) * doppler, 0.021 * level, false)
          nextBrake = now + 4 + random() * 6
        }
        if (now > nextHorn && car.stuck > 3 && !car.wait && random() < 0.23 * dt) {
          const base = (heavy ? 286 : 386) + random() * 28
          accent(v.pan, now, base, 0.026 * level, true)
          accent(v.pan, now + 0.01, base * 1.201, 0.019 * level, true)
          nextHorn = now + 14 + random() * 14
        }
      }
      v.id = id
      v.distance = distance
      v.speed = speed
    }
    for (const v of available) {
      if (v.id < 0) continue
      v.id = -1
      smooth(v.volume.gain, 0, now, 0.02)
      smooth(v.roll.gain, 0, now, 0.02)
    }
  }
}
