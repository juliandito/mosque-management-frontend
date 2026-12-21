// Port of the Astro tests/browser/layout.spec.ts.
import { expect, test } from '@playwright/test'
import { mockApi } from '../support/mock-api'
import { seedAdminSession } from '../support/session'

for (const width of [320, 390]) {
  test(`public sections fit a ${width}px viewport without horizontal page scrolling`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.setViewportSize({ width, height: 844 })
    for (const section of ['dashboard', 'keuangan', 'khotib', 'infaq']) {
      await page.goto(`/#${section}`)
      await expect(page.locator(`#${section}`)).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, `#${section} overflows at ${width}px`).toBeLessThanOrEqual(1)
    }
  })
}

for (const width of [320, 390]) {
  test(`the admin nav and user management fit a ${width}px viewport`, async ({ page }) => {
    await seedAdminSession(page)
    await mockApi(page)
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/pengguna')
    await expect(page.locator('.user-row')).toHaveCount(3)
    const links = page.locator('.bottom-nav a')
    await expect(links).toHaveCount(5)
    const boxes = await links.evaluateAll((items) =>
      items.map((item) => ({
        overflow: item.scrollWidth - item.clientWidth,
        left: item.getBoundingClientRect().left,
        right: item.getBoundingClientRect().right,
      })),
    )
    for (const box of boxes) {
      expect(box.overflow).toBeLessThanOrEqual(0)
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(width)
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1)

    await page.getByRole('button', { name: '+ Tambah pengguna' }).click()
    const dialog = (await page.locator('#user-dialog').boundingBox())!
    expect(dialog.x).toBeGreaterThanOrEqual(0)
    expect(dialog.x + dialog.width).toBeLessThanOrEqual(width)
  })
}

test('login and finance export dialogs stay inside a 320px viewport', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/#keuangan')

  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await expect(page.locator('#login-dialog')).toBeVisible()
  let box = await page.locator('#login-dialog').boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(320)
  await page.keyboard.press('Escape')

  await page.locator('#finance-export').click()
  await expect(page.locator('#exd')).toBeVisible()
  box = await page.locator('#exd').boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(320)
  const overflow = await page
    .locator('#exd')
    .evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

for (const role of ['anonymous', 'admin'] as const) {
  for (const width of [320, 390, 620]) {
    test(`header controls share the brand row for ${role} at ${width}px`, async ({ page }) => {
      await mockApi(page, { role: 'admin' })
      if (role === 'admin') await seedAdminSession(page)
      await page.setViewportSize({ width, height: 844 })
      await page.goto('/dashboard')
      const account = page.getByRole('button', {
        name: role === 'admin' ? 'Keluar' : 'Masuk',
        exact: true,
      })
      await expect(account).toBeVisible()
      const brand = (await page.locator('.brand').boundingBox())!
      const theme = (await page.getByRole('button', { name: 'Ganti tema' }).boundingBox())!
      const accountBox = (await account.boundingBox())!
      expect(theme.x).toBeGreaterThanOrEqual(brand.x + brand.width)
      expect(accountBox.x).toBeCloseTo(theme.x + theme.width, 0)
      expect(accountBox.y).toBeCloseTo(theme.y, 0)
      expect(Math.abs(theme.y + theme.height / 2 - (brand.y + brand.height / 2))).toBeLessThan(1)
    })
  }
}

test('the retry button stays reachable on a phone when data cannot be loaded', async ({ page }) => {
  await page.route('http://127.0.0.1:8080/**', (route) => route.abort())
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/dashboard')
  const retry = page.getByRole('button', { name: 'Coba lagi' })
  await expect(retry).toBeVisible()
  const chip = (await page.locator('#data-status').boundingBox())!
  const box = (await retry.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(chip.x + chip.width)
})
