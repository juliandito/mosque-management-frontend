// Port of the Astro tests/browser/layout.spec.ts.
import { expect, test } from '@playwright/test'
import { mockApi } from '../support/mock-api'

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
