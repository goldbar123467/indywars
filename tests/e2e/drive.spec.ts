import { test, expect, type Page } from '@playwright/test'
import type { Pose } from '../../src/gameplay/drive'
type Report = {
  ready: boolean
  backend: string
  pose: Pose
  speed: number
  props: number
  roads: number
  buildings: number
  distance: number
  routeError: number
  benchmark: null | { elapsedMs: number }
}
declare global {
  interface Window {
    circleCity: Report
  }
}
async function ready(page: Page, backend: string) {
  await page.waitForFunction(() => window.circleCity?.ready)
  const report = await page.evaluate(() => window.circleCity)
  expect(report.backend).toBe(backend)
  expect(report.props).toBe(50)
  expect(report.buildings).toBeGreaterThan(900)
  expect(report.roads).toBeGreaterThan(600)
}
for (const backend of ['WebGPU', 'WebGL2']) {
  test(
    backend + ' loads optimized assets, drives, saves, reloads and loops the circle',
    async ({ page }, info) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text())
      })
      page.on('response', (r) => {
        if (!r.ok() && r.status() !== 304) errors.push(r.url() + ': ' + r.status())
      })
      const path = backend === 'WebGPU' ? '/?backend=auto' : '/?backend=webgl'
      await page.goto(path)
      await ready(page, backend)
      await page.keyboard.down('w')
      await page.waitForFunction(() => window.circleCity.pose.z < 112)
      await page.keyboard.up('w')
      await page.keyboard.down('Space')
      await page.waitForFunction(() => Math.abs(window.circleCity.speed) < 0.15)
      await page.keyboard.up('Space')
      await page.keyboard.press('Escape')
      const saved = await page.evaluate(() => window.circleCity.pose)
      await page.getByText('Save position', { exact: true }).click()
      await expect(page.getByText('Position saved')).toBeVisible()
      await page.reload()
      await ready(page, backend)
      await page.keyboard.press('Escape')
      await page.getByText('Load position', { exact: true }).click()
      await expect(page.getByText('Position loaded')).toBeVisible()
      expect((await page.evaluate(() => window.circleCity.pose)).z).toBeCloseTo(saved.z, 1)
      await page.keyboard.press('F3')
      await expect(page.getByText('Telemetry')).toBeVisible()
      await page.getByRole('button', { name: 'Bloom on' }).click()
      await expect(page.getByRole('button', { name: 'Bloom off' })).toBeVisible()
      await page.getByRole('button', { name: 'Bloom off' }).click()
      await page.keyboard.press('F3')
      await page.keyboard.press('r')
      await page.waitForFunction(() => window.circleCity.pose.z > 127)
      await page.keyboard.down('w')
      await page.waitForFunction(
        () => window.circleCity.pose.z < 54 && Math.abs(window.circleCity.speed) < 0.5,
      )
      await page.keyboard.up('w')
      expect((await page.evaluate(() => window.circleCity.pose)).z).toBeGreaterThan(52)
      await page.keyboard.down('s')
      await page.waitForFunction(() => window.circleCity.pose.z > 60)
      await page.keyboard.up('s')
      await page.goto(path + '&bench=downtown_drive')
      await ready(page, backend)
      await page.waitForFunction(() => window.circleCity.benchmark !== null, null, { timeout: 45000 })
      const { benchmark, distance, routeError } = await page.evaluate(() => window.circleCity)
      expect(benchmark?.elapsedMs).toBeGreaterThanOrEqual(30000)
      expect(distance).toBeGreaterThan(350)
      expect(routeError).toBeLessThan(5)
      await page.screenshot({ path: info.outputPath(backend + '.png') })
      expect(errors).toEqual([])
    },
  )
}
