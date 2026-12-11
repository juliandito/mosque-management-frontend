import { expect, test } from '@playwright/test'

test('navigates portal views with path routes', async ({ page }) => {
  await page.goto('/keuangan')

  await expect(page).toHaveURL(/\/keuangan$/)
  await expect(page.locator('#keuangan')).toBeVisible()
  await page.locator('#finance-search').fill('sementara')

  await page.getByRole('link', { name: 'Infaq/Sedekah' }).click()

  await expect(page).toHaveURL(/\/infaq$/)
  await expect(page.locator('#infaq')).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Navigasi utama' })
    .getByRole('link', { name: 'Keuangan' })
    .click()
  await expect(page.locator('#finance-search')).toHaveValue('sementara')
})

test('migrates legacy hash URLs to path routes', async ({ page }) => {
  await page.goto('/#khotib')

  await expect(page).toHaveURL(/\/khotib$/)
  await expect(page.locator('#khotib')).toBeVisible()
})
