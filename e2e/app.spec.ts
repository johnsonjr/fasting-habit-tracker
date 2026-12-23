import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

let problems: string[] = []

// Every test also fails on an uncaught error or anything the Content Security Policy blocks.
test.afterEach(() => expect(problems).toEqual([]))

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => { if (message.text().includes('Content Security Policy')) problems.push(message.text()) })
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
  await page.getByRole('button', { name: 'Add', exact: true }).click()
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

test('opens and keeps working offline after the first visit', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Complete No sugar' }).click()
  await expect(page.getByRole('button', { name: 'Uncheck No sugar' })).toBeVisible()
})

test('an export can be imported into an empty app', async ({ page }) => {
  await page.getByPlaceholder('Add a daily habit').fill('Read 10 pages')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON' }).click(),
  ])
  const path = await download.path()
  await page.evaluate(() => window.localStorage.clear())
  await page.reload()

  await page.getByLabel('Import file').setInputFiles(path)
  await expectNoSeriousViolations(page)
  await page.getByRole('button', { name: 'Replace my data' }).click()

  await expect(page.getByRole('button', { name: 'Complete Read 10 pages' })).toBeVisible()
})

test('a past day can be backfilled from the history', async ({ page }) => {
  const day = page.getByRole('button', { name: 'Walk 30 minutes, Sat, Jun 20' })
  await page.getByLabel('Habit shown in history').selectOption({ label: 'Walk 30 minutes' })
  await day.click()
  await page.reload()
  await page.getByLabel('Habit shown in history').selectOption({ label: 'Walk 30 minutes' })

  await expect(day).toHaveAttribute('aria-pressed', 'true')
})

test('a forgotten fast can be added and deleted', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a missed fast' }).click()
  await page.getByRole('button', { name: 'Save fast' }).click()
  await expect(page.getByRole('button', { name: 'Uncheck Complete fasting window' })).toBeVisible()

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: /Delete fast ending/ }).click()
  await expect(page.getByRole('button', { name: 'Complete Complete fasting window' })).toBeVisible()
})

test('weekly insights appear once there is enough history', async ({ page }) => {
  await expect(page.getByText('Keep logging.')).toBeVisible()
  await page.evaluate(() => {
    const habits = [{ id: 'a', name: 'Walk', createdAt: '2026-06-01', archivedAt: null, isFasting: false }]
    window.localStorage.setItem('fasting-habit-tracker:v1', JSON.stringify({ version: 1, habits, completions: { '2026-06-26': ['a'], '2026-06-25': ['a'] } }))
  })
  await page.reload()

  await expect(page.getByText('up from 0% the week before')).toBeVisible()
  await expect(page.getByText('do not show that one thing causes another')).toBeVisible()
  await expectNoSeriousViolations(page)
})

test('has no serious accessibility violations', async ({ page }) => {
  await expectNoSeriousViolations(page)

  // Also check the states that only appear after interaction.
  await page.getByRole('button', { name: 'Start fasting' }).click()
  await page.getByRole('button', { name: 'Complete No sugar' }).click()
  await page.getByRole('button', { name: 'Archive' }).first().click()
  await page.getByRole('button', { name: /Show archived/ }).click()
  await page.getByRole('button', { name: 'Add a missed fast' }).click()
  for (const [date, top] of [['2026-06-26', '122'], ['2026-06-27', '118']]) {
    await page.getByLabel('Check-in date').fill(date!)
    await page.getByPlaceholder('BP top').fill(top!)
    await page.getByPlaceholder('BP bottom').fill('78')
    await page.getByRole('button', { name: /check-in$/ }).click()
  }
  await expect(page.getByRole('img', { name: /Blood pressure from 122\/78 to 118\/78/ })).toBeVisible()
  await expectNoSeriousViolations(page)
})

test('an unconfigured build stays on its own origin and within its security policy', async ({ page, baseURL }) => {
  const outside: string[] = []
  page.on('request', (request) => { if (!request.url().startsWith(baseURL!)) outside.push(request.url()) })
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (event) => console.error(`CSP ${event.violatedDirective}`)))
  const violations: string[] = []
  page.on('console', (message) => { if (message.text().startsWith('CSP ')) violations.push(message.text()) })
  await page.reload()
  await page.getByRole('button', { name: 'Start fasting' }).click()

  await expect(page.getByText('Cloud backup')).toHaveCount(0)
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1)
  expect(outside).toEqual([])
  expect(violations).toEqual([])
})
