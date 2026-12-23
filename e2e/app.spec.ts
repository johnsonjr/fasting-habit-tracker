import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-27T12:00:00') })
  await page.goto('/')
})

async function expectNoSeriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  const serious = violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
  expect(serious).toEqual([])
}

test('habits and check-ins survive a reload', async ({ page }) => {
  await page.getByPlaceholder('Add a daily habit').fill('Read 10 pages')
  await page.getByRole('button', { name: 'Add' }).click()
  await page.getByRole('button', { name: 'Complete Read 10 pages' }).click()
  await page.getByPlaceholder('Optional').fill('180.5')
  await page.getByRole('button', { name: 'Save check-in' }).click()

  await page.reload()

  await expect(page.getByRole('button', { name: 'Uncheck Read 10 pages' })).toBeVisible()
  await expect(page.getByPlaceholder('Optional')).toHaveValue('180.5')
})

test('a full fast survives a reload and completes the fasting habit', async ({ page }) => {
  await page.getByRole('button', { name: 'Start fasting' }).click()
  await page.clock.fastForward('16:00:00')
  await page.reload()
  await page.getByRole('button', { name: 'End fast' }).click()

  await expect(page.getByText('Target reached')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Uncheck Complete fasting window' })).toBeVisible()
})

test('export downloads the stored data', async ({ page }) => {
  await page.getByRole('button', { name: 'Complete No sugar' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON' }).click(),
  ])
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'))

  expect(exported.version).toBe(1)
  expect(exported.completions['2026-06-27']).toEqual(['default-3'])
})

test('habit actions are visible without hover on touch screens', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'touch devices only')
  await expect(page.locator('.row-actions').first()).toHaveCSS('opacity', '1')
})

test('has no serious accessibility violations', async ({ page }) => {
  await expectNoSeriousViolations(page)

  // Also check the states that only appear after interaction.
  await page.getByRole('button', { name: 'Start fasting' }).click()
  await page.getByRole('button', { name: 'Complete No sugar' }).click()
  await page.getByRole('button', { name: 'Archive' }).first().click()
  await page.getByRole('button', { name: /Show archived/ }).click()
  await expectNoSeriousViolations(page)
})
