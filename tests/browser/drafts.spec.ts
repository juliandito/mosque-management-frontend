// Draft transactions (migration doc §1.2.8): only admin and staff see them, only in the finance
// table, marked "Draf"; every total, chart and export stays published-only.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from '../support/mock-api'
import { seedAdminSession } from '../support/session'
import { stabilize } from '../support/stabilize'

const TOTALS = [
  '#finance-income',
  '#finance-expense',
  '#finance-balance',
  '#finance-month-in',
  '#finance-month-out',
]
const DASHBOARD = [
  '#dashboard-bri',
  '#dashboard-cash',
  '#dashboard-income-month',
  '#dashboard-income',
]

async function figures(page: Page): Promise<string[]> {
  await page.goto('/#dashboard')
  const dashboard = await Promise.all(DASHBOARD.map((id) => page.locator(id).innerText()))
  await page.goto('/#keuangan')
  await expect(page.locator('#finance-rows tr').first()).toBeVisible()
  const finance = await Promise.all(TOTALS.map((id) => page.locator(id).innerText()))
  return [...dashboard, ...finance]
}

test('visitors never receive or see draft transactions', async ({ page }) => {
  await stabilize(page)
  const api = await mockApi(page, { drafts: true })
  await page.goto('/#keuangan')
  await expect(page.locator('#finance-rows tr').first()).toBeVisible()
  await expect(page.locator('#finance-rows')).not.toContainText('Draf donasi besar')
  await expect(page.locator('#finance-rows .chip.muted')).toHaveCount(0)
  expect(api.requests.every((request) => !request.authorized)).toBe(true)
})

for (const role of ['admin', 'staff'] as const) {
  test(`${role} sees drafts marked in the table while totals stay published-only`, async ({
    browser,
  }) => {
    const anonymous = await browser.newPage()
    await stabilize(anonymous)
    await mockApi(anonymous, { drafts: true })
    const expected = await figures(anonymous)
    await anonymous.close()

    const page = await browser.newPage()
    await stabilize(page)
    await seedAdminSession(page)
    await mockApi(page, { drafts: true, role })
    await page.goto('/#keuangan')
    await expect(page.locator('#logout')).toBeVisible()
    const draftRow = page.locator('#finance-rows tr', { hasText: 'Draf donasi besar' })
    await expect(draftRow).toBeVisible()
    await expect(draftRow.locator('.chip.muted')).toHaveText('Draf')
    expect(await figures(page)).toEqual(expected)

    await page.locator('#logout').click()
    await expect(page.locator('#login-open')).toBeVisible()
    await expect(page.locator('#finance-rows')).not.toContainText('Draf donasi besar')
    await page.close()
  })
}
