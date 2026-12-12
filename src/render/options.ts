import { lutFiles } from './luts'

export const presets = { Low: 0.8, Medium: 0.9, High: 1, Ultra: 1, Custom: 1 }
export type Preset = keyof typeof presets
export const weatherTypes = ['clear', 'overcast', 'rain', 'thunderstorm', 'fog', 'snow']
export const seasons = ['spring', 'summer', 'fall', 'winter']
export const filters = Object.keys(lutFiles)

export function graphicsOptions(query: URLSearchParams, gpu: boolean) {
  const preset = query.get('preset')
  return {
    backend: gpu ? 'WebGPU' : 'WebGL2',
    preset: (preset && Object.hasOwn(presets, preset) ? preset : gpu ? 'High' : 'Medium') as Preset,
    scale: 1,
    bloom: true,
    wire: false,
    aces: query.get('tone') !== 'agx',
    gpuMs: 0,
    hour: 13,
    season: 'summer',
    weather: 'clear',
    filter: 'Default',
    exposure: 1.02,
    fov: 58,
    grain: 0.15,
    particles: 1,
    borders: false,
    focus: 8,
    aperture: 0,
    height: 0,
    onFoot: false,
    aiming: false,
    pitch: 0,
    reduceMotion: false,
    photo: false,
    title: false,
    radius: 52,
    dynamic: true,
    effects: {
      shadows: true,
      ao: true,
      ssr: true,
      bloom: true,
      aa: true,
      motionBlur: false,
      dof: true,
      lut: true,
      vignette: true,
      grain: true,
      aberration: true,
      dirt: true,
      sharpen: true,
      particles: true,
      fog: true,
    } as Record<string, boolean>,
    costs: {} as Record<string, number>,
  }
}
export type Graphics = ReturnType<typeof graphicsOptions>

const lighting: Record<string, [number, string, string?]> = {
  drive: [13.1, 'clear'],
  title: [16.3, 'clear'],
  circle_noon: [12, 'clear'],
  circle_night_rain: [21.7, 'rain'],
  massave_dusk: [18.25, 'clear', 'fall'],
  fountainsq_morning: [7.5, 'clear', 'spring'],
  oval_golden: [17, 'clear'],
  canal_night: [22, 'clear'],
  highway_storm: [14.5, 'thunderstorm'],
  broadripple_snow: [9.2, 'snow', 'winter'],
  circle_golden: [17, 'clear'],
}
export function bookmark(options: Graphics, shot: string, query: URLSearchParams) {
  const [hour, weather, season = 'summer'] = lighting[shot] ?? [13, 'clear']
  const time = Number(query.get('hour') ?? hour)
  options.hour = Number.isFinite(time) ? ((time % 24) + 24) % 24 : hour
  options.season = seasons.find((s) => s === query.get('season')) ?? season
  options.weather = weatherTypes.find((s) => s === query.get('weather')) ?? weather
  options.filter = filters.find((s) => s === query.get('filter')) ?? options.filter
}
