import { test, expect, type Page } from '@playwright/test'
import type { Pose } from '../../src/gameplay/drive'
type Report = {
  ready: boolean
  driving: boolean
  menu: string | null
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
  expect(report.roads).toBeGreaterThan(35000)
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
      await page.getByText('Save / Load', { exact: true }).click()
      await page.getByRole('region', { name: 'Slot 01' }).getByText('Save', { exact: true }).click()
      await expect(page.getByText('Game saved')).toBeVisible()
      await page.reload()
      await ready(page, backend)
      await page.keyboard.press('Escape')
      await page.getByText('Save / Load', { exact: true }).click()
      const slot = page.getByRole('region', { name: 'Slot 01' })
      await slot.getByText('Load', { exact: true }).click()
      await slot.getByText('Load now?', { exact: true }).click()
      await expect(page.getByText('Game loaded')).toBeVisible()
      expect((await page.evaluate(() => window.circleCity.pose)).z).toBeCloseTo(saved.z, 1)
      await page.keyboard.press('F3')
      await expect(page.getByText('Telemetry')).toBeVisible()
      await page.getByRole('button', { name: 'Bloom on' }).click()
      await expect(page.getByRole('button', { name: 'Bloom off' })).toBeVisible()
      await page.getByRole('button', { name: 'Bloom off' }).click()
      await page.keyboard.press('F3')
      await page.keyboard.press('f')
      await page.waitForFunction(() => !window.circleCity.driving)
      await page.keyboard.press('f')
      await page.waitForFunction(() => window.circleCity.driving)
      await page.keyboard.press('m')
      await page.waitForFunction(() => window.circleCity.menu === 'map')
      await page.keyboard.press('Escape')
      await page.keyboard.press('p')
      await page.waitForFunction(() => window.circleCity.menu === 'photo')
      await page.keyboard.press('p')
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
