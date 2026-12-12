import { expect, it } from 'vitest'
import { Heat } from '../../src/gameplay/heat'
import { jobs, Mission } from '../../src/gameplay/missions'
import scenes from '../../src/story/scenes.json'
import { newSave, readSave } from '../../src/core/save'
import { idm, green } from '../../src/world/traffic'
import { Node, Network } from '../../src/world/graph'
import type { MapData } from '../../src/world/assets'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import manifest from '../../public/assets/manifest.json'
import { at } from '../../src/gameplay/locations'
const a = { x: 0, z: 0 },
  b = { x: 200, z: 0 }
it('requires a witness and clears heat after leaving a search zone', () => {
  const h = new Heat()
  h.report(3, a, false)
  expect(h.level).toBe(0)
  h.report(4, a, true)
  h.tick(4, b, false, false)
  expect(h.tick(7, { x: -210, z: 0 }, false, false)).toBe('escape')
  h.set(5, b)
  expect(h.tick(3.1, b, true, true)).toBe('arrest')
})
it('brakes behind a stopped lead and alternates signal directions', () => {
  expect(idm(10, 18, 4, 0)).toBeLessThan(0)
  expect(idm(3, 18, 100, 3)).toBeGreaterThan(0)
  const n = new Node(0, 0)
  expect(green(1, 0, n)).toBe(true)
  expect(green(1, Math.PI / 2, n)).toBe(false)
  expect(green(13, Math.PI / 2, n)).toBe(true)
})
it('accepts real-scale destinations and rejects unusable saves', () => {
  const data = newSave()
  data.car = { ...at('lake'), yaw: 1 }
  expect(readSave(data)?.car).toEqual(data.car)
  expect(readSave({ ...data, model: 'unknown' })).toBeNull()
  expect(readSave({ ...data, car: { ...data.car, x: 500000 } })).toBeNull()
})
it('all 15 episode scripts and side activities reach payout on their stated conditions', () => {
  const list = jobs([a, b], [a, b])
  expect(list.filter((x) => x.kind === 'story')).toHaveLength(15)
  expect(scenes.map((s) => s.job)).toEqual(list.filter((x) => x.kind === 'story').map((x) => x.id))
  for (const job of list) {
    const m = new Mission(job)
    for (let i = 0; i < 1000 && !m.done && !m.failed; i++) {
      const step = m.step
      m.tick(0.25, {
        p: a,
        driving: step.type !== 'exit',
        speed: 0,
        hp: 100,
        heat: 0,
        target: a,
        targetDone: true,
      })
    }
    expect(m.failed, job.id).toBe('')
    expect(m.done, job.id).toBe(true)
  }
})
it('retries from the latest checkpoint after a missed time limit', () => {
  const m = new Mission(jobs([a], [b]).find((j) => j.id === 'race')!)
  const state = { p: a, driving: true, speed: 0, hp: 100, heat: 0, target: a, targetDone: true }
  for (let i = 0; i < 4; i++) m.tick(0.1, state)
  m.tick(140, { ...state, target: b })
  expect(m.failed).toBeTruthy()
  m.retry()
  expect(m.step.type).toEqual('timer')
  expect(m.failed).toBe('')
})
it('routes through the packaged road network from the Circle to the garage', () => {
  const map = JSON.parse(
    gunzipSync(readFileSync('public/assets/' + manifest.map.file)).toString(),
  ) as MapData
  const graph = new Network(map)
  expect(map.roads.length).toBeGreaterThan(35000)
  const path = graph.route(at('circle'), at('garage'))
  expect(path.length).toBeGreaterThan(20)
  expect(graph.closest(at('speedway')).d).toBeLessThan(15)
}, 15000)
