// The searchable select in each form that uses it (components/ui/SearchableSelect.tsx).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from '../support/mock-api'
import { choices, pick } from '../support/searchable'
import { seedAdminSession } from '../support/session'
import { stabilize } from '../support/stabilize'

test.beforeEach(async ({ page }) => {
  await stabilize(page)
  await seedAdminSession(page)
})

async function openSchedule(page: Page, date = '2026-11-13') {
  await page.goto('/khotib')
  await page
    .locator(`[data-management-action="edit-khotib-date"][data-management-date="${date}"]`)
    .click()
  await expect(page.locator('#management-dialog')).toBeVisible()
  return page.locator('#management-field-khotib_name')
}

test('the schedule finds a khotib by part of the name', async ({ page }) => {
  const api = await mockApi(page)
  const name = await openSchedule(page)
  await expect(name).toHaveValue('Ust. Gilang')
  await name.click()
  await expect(choices(name)).toHaveCount(6)
  await page.keyboard.type('joko')
  await expect(choices(name)).toHaveText(['Ust. Joko', '+ Tambah “joko”'])
  await page.keyboard.press('Enter')
  await expect(name).toHaveValue('Ust. Joko')
  await expect(page.locator('#management-dialog')).toBeVisible()
  await page.locator('#management-save').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  expect(api.store.khotib_schedules[1]).toMatchObject({ khotib_name: 'Ust. Joko' })
})

test('Escape closes the list, then the dialog', async ({ page }) => {
  await mockApi(page)
  const name = await openSchedule(page)
  await name.click()
  await page.keyboard.type('zzz')
  await page.keyboard.press('Escape')
  await expect(choices(name)).toHaveCount(0)
  await expect(name).toHaveValue('Ust. Gilang')
  await expect(page.locator('#management-dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#management-dialog')).toBeHidden()
})

test('an unknown khotib is registered from the schedule form', async ({ page }) => {
  const api = await mockApi(page)
  const name = await openSchedule(page)
  await page.locator('#management-field-notes').fill('Pengganti')
  await pick(name, '+ Tambah “Ust. Baru”', 'Ust. Baru')
  await expect(name).toHaveValue('Ust. Baru')
  // The rest of the form is untouched.
  await expect(page.locator('#management-field-notes')).toHaveValue('Pengganti')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  expect(api.store.khotibs.map((row) => row.name)).toContain('Ust. Baru')
  expect(api.store.khotib_schedules[1]).toMatchObject({
    khotib_name: 'Ust. Baru',
    notes: 'Pengganti',
  })
})

test('a failed registration is reported and an uncertain one is checked', async ({ page }) => {
  const api = await mockApi(page)
  const name = await openSchedule(page)
  api.failNext({ method: 'POST', path: '/items/khotibs', status: 503 })
  await pick(name, '+ Tambah “Ust. Baru”', 'Ust. Baru')
  await expect(page.locator('#management-error')).toContainText('belum dapat ditambahkan')
  await expect(name).toHaveValue('Ust. Gilang')
  await expect(page.locator('#management-save')).toBeEnabled()

  api.failNext({ method: 'POST', path: '/items/khotibs', status: 503, apply: true })
  await pick(name, '+ Tambah “Ust. Baru”', 'Ust. Baru')
  await expect(name).toHaveValue('Ust. Baru')
  await expect(page.locator('#management-error')).toBeEmpty()
  expect(api.store.khotibs).toHaveLength(6)
})

test('a kajian speaker is suggested or typed', async ({ page }) => {
  const api = await mockApi(page)
  await page.goto('/dashboard')
  const create = page.locator(
    '[data-management-action="create"][data-management-collection="kajian_schedules"]',
  )
  const speaker = page.locator('#management-field-speaker')
  for (const [search, expected] of [
    ['kurnia', 'Ust. Kurnia'],
    ['Ust. Tamu', 'Ust. Tamu'],
  ]) {
    await create.click()
    await page.locator('#management-field-date').fill('2026-11-25')
    if (search === expected) await speaker.fill(search)
    else await pick(speaker, expected, search)
    await page.locator('#management-save').click()
    await expect(page.locator('#management-dialog')).toBeHidden()
    expect(api.store.kajian_schedules.at(-1)).toMatchObject({ speaker: expected })
  }
})

test('the maklumat takes a registered khotib or a substitute', async ({ page }) => {
  await mockApi(page)
  await page.goto('/khotib')
  await page.getByRole('button', { name: 'Susun Maklumat' }).click()
  const name = page.locator('#mk-khatib')
  const output = page.locator('#mk-output')
  await expect(name).toHaveValue('Ust. Gilang')
  await page.locator('#mkg').click()
  await expect(output).toHaveValue(/khotib yang dijadwalkan adalah Ust\. Gilang\./)

  // Another name makes the generated text stale.
  await pick(name, 'Ust. Irfan', 'irf')
  await expect(output).toHaveValue('')
  await name.fill('Ust. Pengganti')
  await page.locator('#mkg').click()
  await expect(output).toHaveValue(/khotib yang dijadwalkan adalah Ust\. Pengganti\./)
})

test('the finance table filters by a searched category and back to all', async ({ page }) => {
  await mockApi(page)
  await page.goto('/keuangan')
  const category = page.getByLabel('Kategori', { exact: true })
  const rows = page.locator('#finance-rows')
  await expect(category).toHaveAttribute('placeholder', 'Semua kategori')
  await expect(rows).toContainText('Infaq Jumat')
  const all = await rows.locator('tr').count()
  await pick(category, 'Operasional', 'opera')
  await expect(rows).not.toContainText('Infaq Jumat')
  await expect(rows).toContainText('Operasional')
  await category.click()
  await choices(category).filter({ hasText: 'Semua kategori' }).click()
  await expect(category).toHaveValue('')
  await expect(rows.locator('tr')).toHaveCount(all)
})

for (const width of [320, 390]) {
  test(`the list is fully visible inside a dialog at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 560 })
    await mockApi(page)
    const name = await openSchedule(page)
    await name.click()
    const popup = page.locator('.search-select-popup')
    await expect(popup).toBeVisible()
    const box = (await popup.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeLessThanOrEqual(560)
    // Not clipped by the scrolling dialog: every corner hits the list itself.
    const hits = await popup.evaluate((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect()
      return [
        [left + 12, top + 12],
        [right - 12, bottom - 12],
      ].every(([x, y]) => element.contains(document.elementFromPoint(x, y)))
    })
    expect(hits).toBe(true)
    // It leaves the field itself uncovered.
    const field = (await name.boundingBox())!
    expect(box.y >= field.y + field.height || box.y + box.height <= field.y).toBe(true)
  })
}
