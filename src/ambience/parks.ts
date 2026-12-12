import { shift, type XY } from '../world/graph'
import { green } from '../world/traffic'
import { clamp, gain, stereo, type Frame, type Mix } from './mix'

// Match the planted park boundaries and rows in places.py and greenery.py.
function trees(map: Mix['game']['map'] & { parks?: XY[][] }) {
  const points: XY[] = []
  for (const ring of map.parks ?? []) {
    for (let i = 0; i < ring.length; i += 3) points.push(ring[i])
  }
  for (let i = 0; i < 12; i++) {
    const a = ((Math.floor(i / 3) * 90 + 25 + (i % 3) * 20) * Math.PI) / 180
    points.push([69.5 * Math.cos(a), -69.5 * Math.sin(a)])
  }
  for (const side of [-1, 1]) {
    for (const z of side < 0 ? [79, 94, 113, 133] : [73, 89, 119, 129, 142])
      points.push([-2.82 - (z - 103) * 0.029 + side * 9.4, z])
    for (const [x, z, depth] of [
      [89, -386, 114],
      [94, -541, 115],
      [98, -701, 114],
      [105, -913, 237],
    ]) {
      for (let i = -2; i <= 2; i++) {
        const dz = i * depth * 0.193
        points.push([x + side * 45 - dz * 0.029, z + dz])
      }
    }
    for (let i = 0; i < 35; i++) {
      const y = 203 + i * 24
      points.push([-615 + (y - 165) * 0.029 + side * 16.64, -y - 9])
    }
  }
  for (let i = 0; i < 9; i++) points.push([1440 + (i % 2) * 6, -11220 + i * 19])
  for (let i = 0; i < 10; i++) points.push([-1210 + i * 11, 174])
  return points.concat(map.shoreline ?? [])
}

export function parks({ ctx, game, street, random, noise }: Mix) {
  const canopy = trees(game.map)
  let bird = 0,
    leaves = 0,
    drip = 0,
    crossing = 0

  function whistle(
    to: AudioNode,
    t: number,
    duration: number,
    level: number,
    start: number,
    crest: number,
    end: number,
  ) {
    const source = ctx.createOscillator()
    const envelope = gain(to)
    source.frequency.setValueAtTime(start, t)
    source.frequency.exponentialRampToValueAtTime(crest, t + duration * 0.35)
    source.frequency.exponentialRampToValueAtTime(end, t + duration)
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(level, t + duration * 0.09)
    envelope.gain.linearRampToValueAtTime(level * 0.72, t + duration * 0.45)
    envelope.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    source.connect(envelope)
    source.start(t)
    source.stop(t + duration)
  }

  function foliage({ now, x, z, pan, daylight, wet }: Frame) {
    let closest: XY | undefined
    let best = 55 ** 2
    for (const tree of canopy) {
      const d = (tree[0] - x) ** 2 + (tree[1] - z) ** 2
      if (d < best) {
        best = d
        closest = tree
      }
    }
    if (!closest) {
      leaves = bird = now + 0.6
      return
    }
    const strength = 1 - best / 55 ** 2
    const direction = pan(...closest)
    if (now >= leaves) {
      // Short, uneven gusts with fresh noise offsets keep the canopy from looping.
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      source.playbackRate.value = 0.75 + random() * 0.5
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 1900 + random() * 1800
      const rustle = gain(stereo(street, direction * 0.75))
      const peak = strength * (0.015 + random() * 0.022)
      const duration = 0.66 + random() * 1.3
      rustle.gain.setValueAtTime(0, now)
      for (let i = 1; i < 10; i++) {
        const level = peak * Math.sin((i * Math.PI) / 10) * (0.45 + random() * 0.55)
        rustle.gain.linearRampToValueAtTime(level, now + (duration * i) / 10)
      }
      rustle.gain.linearRampToValueAtTime(0, now + duration)
      source.connect(band).connect(rustle)
      source.start(now, random() * noise.duration)
      source.stop(now + duration)
      leaves = now + duration + random() * 1.2
    }
    if (now >= bird) {
      bird = now + 2.7 + random() * 5
      if (wet || daylight < 0.2) return
      const perch = stereo(street, direction)
      const hz = 1760 + random() * 990
      const level = 0.019 * strength * daylight
      if (random() < 0.38) {
        whistle(perch, now, 0.21, level, hz * 0.87, hz * 1.04, hz * 1.32)
        whistle(perch, now + 0.28, 0.15, level * 0.72, hz * 1.2, hz, hz * 0.81)
        return
      }
      whistle(perch, now, 0.14, level, hz, hz * 1.26, hz * 0.92)
      whistle(perch, now + 0.18, 0.1, level * 0.8, hz * 1.15, hz * 0.96, hz * (1.1 + random() * 0.42))
      if (random() < 0.42) whistle(perch, now + 0.31, 0.085, level * 0.62, hz, hz * 1.24, hz * 1.3)
    }
  }

  return (frame: Frame) => {
    const { now, wet, pan, room, onFoot } = frame
    if (room) return
    if (now >= leaves || now >= bird) foliage(frame)
    if (wet && now >= drip) {
      drip = now + 0.18 + random() ** 2 * 1.3
      const hz = 670 + random() * 1450
      whistle(
        stereo(street, random() * 1.8 - 0.9),
        now,
        0.043,
        0.009 + random() * 0.01,
        hz,
        hz * 1.58,
        hz * 1.9,
      )
    }
    if (!onFoot || now < crossing) return
    crossing = now + 0.42
    const t = game.pop.time
    let closest = 24,
      direction = 0
    // Use the visible mast's curb offset and only sound the opening of a walk phase.
    for (const { b, yaw, road, length } of game.net.near(frame, 44)) {
      if (!b.signal || b.stop || !green(t, yaw, b) || green(t - 1.3, yaw, b)) continue
      const p = shift(
        { x: b.x, z: b.z, yaw },
        -Math.min(road.width * 0.57 + 1, length * 0.73),
        road.width * 0.5 + 0.52,
      )
      const d = Math.hypot(p.x - frame.x, p.z - frame.z)
      if (d < closest) {
        closest = d
        direction = pan(p.x, p.z)
      }
    }
    if (closest < 24) {
      const mast = stereo(street, direction)
      const level = 0.021 * clamp(1 - closest / 24)
      for (const dt of [0, 0.14, 0.28]) whistle(mast, now + dt, 0.072, level, 886, 897, 880)
      crossing = now + 5
    }
  }
}
