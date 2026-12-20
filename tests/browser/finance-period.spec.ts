// The year sits on the trend chart; the month sits below it and filters only the data below.
import { expect, test } from '@playwright/test'
import { mockApi } from '../support/mock-api'
import { stabilize } from '../support/stabilize'

test('month and year filter the table, breakdown and totals together', async ({ page }) => {
  await stabilize(page)
  await mockApi(page, { role: null })
  await page.goto('/#keuangan')
  const info = page.locator('#finance-page')
  await expect(info).toContainText('46 transaksi')

  // The chart always covers the whole year, so the month is placed after it and leaves it alone.
  const chart = page.locator('#ch')
  const wholeYear = await chart.innerHTML()
  const chartBox = (await chart.boundingBox())!
  const monthBox = (await page.getByLabel('Bulan laporan').boundingBox())!
  expect(monthBox.y).toBeGreaterThan(chartBox.y + chartBox.height)

  await page.getByLabel('Bulan laporan').selectOption('03')
  await expect(info).toContainText('4 transaksi')
  await expect(page.locator('#finance-rows')).toContainText('Infaq Jumat bulan 03')
  await expect(page.locator('#finance-income')).toContainText('3.350.000')
  await expect(page.locator('#finance-month-in')).toContainText('2.250.000')
  expect(await chart.innerHTML()).toBe(wholeYear)

  await page.getByLabel('Tahun laporan').selectOption('2025')
  await expect(page.locator('#finance-period-note')).toHaveText(
    'Tidak ada transaksi pada Maret 2025.',
  )
  await expect(page.locator('#finance-rows')).toContainText('Tidak ada transaksi yang sesuai.')

  await page.getByLabel('Bulan laporan').selectOption('')
  await expect(info).toContainText('5 transaksi')
  await expect(page.locator('#finance-rows')).toContainText('Donasi renovasi')
})

test('recent years without transactions can be selected and are marked', async ({ page }) => {
  await stabilize(page)
  await mockApi(page, { role: null })
  await page.goto('/#keuangan')
  await expect(page.locator('#finance-page')).toContainText('46 transaksi')
  await expect(page.locator('#cy option')).toHaveText([
    '2026',
    '2025',
    '2024 (kosong)',
    '2023 (kosong)',
    '2022 (kosong)',
  ])
  await page.getByLabel('Tahun laporan').selectOption('2024')
  await expect(page.locator('#finance-period-note')).toHaveText(
    'Tidak ada transaksi pada tahun 2024.',
  )
})
