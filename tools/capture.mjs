import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const shots = process.argv[2] === 'shots'
const folder = 'docs/shots/M9'
mkdirSync(folder, { recursive: true })
const port = shots ? 4174 : 4175
const host = '127.0.0.1'
const server = await preview({ preview: { host, port, strictPort: true } })
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: ['--enable-gpu', '--enable-precise-memory-info'],
})
const errors = []
async function open(search, width, height, throttle = false) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  let bytes = 0
  cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength))
  if (throttle)
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 35,
      downloadThroughput: 6250000,
      uploadThroughput: 1250000,
    })
  await page.goto('http://' + host + ':' + port + '/?' + search)
  await page.waitForFunction(() => window.circleCity?.ready)
  await page.evaluate(() => document.fonts.ready)
  return { page, bytes }
}
try {
  if (shots) {
    for (const id of [
      'title',
      'drive',
      'circle_noon',
      'circle_night_rain',
      'massave_dusk',
      'fountainsq_morning',
      'oval_golden',
      'canal_night',
      'highway_storm',
      'broadripple_snow',
    ]) {
      const query = id === 'title' ? '' : 'shot=' + id
      const { page } = await open(query, 1920, 1080)
      await page.waitForFunction(() => window.circleCity.frames > 55 && window.circleCity.chunks > 0)
      await page.screenshot({ path: folder + '/' + id + '.png' })
      console.log(id)
      await page.close()
    }
  } else {
    const hardware = (await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo')).gpu
      .devices[0]
    const report = {
      date: new Date().toISOString(),
      commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      chrome: browser.version(),
      hardware,
      route: 'downtown_drive',
      warmupSeconds: 2,
      runs: [],
    }
    for (const [backend, preset, width, height] of [
      ['WebGPU', 'High', 2560, 1440],
      ['WebGL2', 'Low', 1920, 1080],
    ]) {
      const q = 'backend=' + (backend === 'WebGL2' ? 'webgl' : 'auto') + '&preset=' + preset
      const cold = await open(q, width, height, true)
      const firstPlayableMs = await cold.page.evaluate(() => window.circleCity.loadedMs)
      await cold.page.close()
      const { page } = await open(q + '&bench=downtown_drive', width, height)
      await page.waitForFunction(() => window.circleCity.benchmark, null, { timeout: 50000 })
      const data = await page.evaluate(() => window.circleCity)
      const buffer = await page.locator('#game').evaluate((c) => [c.width, c.height])
      const run = {
        backend: data.backend,
        preset,
        width,
        height,
        buffer,
        firstPlayableMs,
        coldBytes: cold.bytes,
        ...data.benchmark,
        routeError: data.routeError,
        distance: data.distance,
      }
      console.log(run)
      report.runs.push(run)
      if (
        data.backend !== backend ||
        data.distance < 350 ||
        data.routeError > 5 ||
        run.fps < (preset === 'High' ? 60 : 30) ||
        firstPlayableMs > 15000 ||
        cold.bytes > 25e6 ||
        !cold.bytes ||
        !run.maxHeapMB ||
        run.maxHeapMB > 600 ||
        run.maxDraws > (preset === 'High' ? 1500 : 600) ||
        run.maxTriangles > (preset === 'High' ? 4e6 : 1e6)
      )
        errors.push('Missed a benchmark gate on ' + backend)
      await page.close()
    }
    writeFileSync('docs/perf/M9.json', JSON.stringify(report, null, 2) + '\n')
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
