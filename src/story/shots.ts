import { names, type Place } from '../gameplay/locations'
import type { Step } from '../gameplay/missions'
import scenes from './scenes.json'

export function shot(job: number, location: Place): Step {
  const id = `scene-${job}`
  const scene = scenes.find((entry) => entry.id === id)
  if (!scene || scene.job !== `story-${job}` || scene.place !== location || !scene.lines.length) {
    throw new Error(`Expected ${id} for story-${job} at ${location} with dialogue`)
  }
  const seconds = scene.lines.reduce(
    (total, { text }) => total + Math.max(2.5, 0.9 + text.split(/\s+/).length * 0.435),
    0,
  )
  return { type: 'cutsceneShot', scene: id, location, text: names[location], seconds }
}
