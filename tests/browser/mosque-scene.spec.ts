// Hero illustration (migration doc §9.5, 7): a still with reduced motion, otherwise a walk.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from '../support/mock-api'

/** Left edge of every visible person, by id. */
async function people(page: Page): Promise<Record<string, number>> {
  return page
    .locator('.ms-walker')
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes
          .filter((node) => getComputedStyle(node).visibility === 'visible')
          .map((node) => [node.getAttribute('data-walker'), node.getBoundingClientRect().x]),
      ),
    )
}

async function openScene(page: Page, reducedMotion: 'reduce' | 'no-preference') {
  await page.emulateMedia({ reducedMotion })
  await mockApi(page)
  await page.goto('/dashboard')
  await expect(page.locator('.mosque-scene')).toBeVisible()
}

test('reduced motion shows three people spaced along the path, standing still', async ({
  page,
}) => {
  await openScene(page, 'reduce')
  // The sections themselves do not animate in either, so positions are final.
  const before = await people(page)
  expect(Object.keys(before)).toEqual(['white', 'blue', 'cream'])
  const unit = (await page.locator('.mosque-scene').boundingBox())!.width / 360
  expect(before.blue - before.white).toBeGreaterThan(30 * unit)
  expect(before.cream - before.blue).toBeGreaterThan(30 * unit)
  await page.waitForTimeout(400)
  expect(await people(page)).toEqual(before)
})

test('otherwise everyone walks towards the mosque', async ({ page }) => {
  await openScene(page, 'no-preference')
  const positionAt = async (time: number) => {
    await page.evaluate((time) => {
      for (const animation of document.getAnimations()) {
        animation.pause()
        animation.currentTime = time
      }
    }, time)
    return people(page)
  }
  // Two moments one full step apart, so that arms and legs are in the same pose.
  const before = await positionAt(500)
  const after = await positionAt(1500)
  expect(Object.keys(before)).toHaveLength(5)
  for (const id of ['mother', 'white', 'blue']) expect(after[id]).toBeGreaterThan(before[id] + 5)
})

test('the whole scene stays inside the hero on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openScene(page, 'reduce')
  const hero = (await page.locator('.hero').boundingBox())!
  const scene = (await page.locator('.mosque-scene').boundingBox())!
  expect(scene.x).toBeGreaterThanOrEqual(hero.x)
  expect(scene.x + scene.width).toBeLessThanOrEqual(hero.x + hero.width)
})
