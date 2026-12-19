// Shared parity helpers: open the same state in the Astro and React builds and compare
// DOM + computed styles + geometry, then pixels (the Astro screenshot is the baseline).
import { expect, type Browser, type Page, type TestInfo } from '@playwright/test'
import { diffSnapshots, snapshot } from './dom-snapshot'
import { mockApi } from './mock-api'
import { seedAdminSession } from './session'
import { stabilize } from './stabilize'

export const ASTRO = 'http://127.0.0.1:4329'
export const REACT = 'http://127.0.0.1:4330'

export type TRole = 'anonymous' | 'admin'
export type TTheme = 'light' | 'dark'

/**
 * Intended differences from the Astro build. Each is a recorded decision (migration doc §7),
 * applied to the Astro reference page before comparing, so the DOM and the pixels of both
 * builds can still be compared exactly.
 */
export const REFERENCE_ADJUSTMENTS: { reason: string; apply: () => void }[] = [
  {
    reason: 'React uses path routes while the Astro reference uses legacy hash links.',
    apply: () => {
      for (const view of ['dashboard', 'keuangan', 'khotib', 'infaq']) {
        for (const link of document.querySelectorAll(`a[href="#${view}"]`)) {
          link.setAttribute('href', `/${view}`)
        }
      }
    },
  },
  {
    reason:
      'Astro computed the exclusion summary before the toggles were in the form, so it read ' +
      '"Tidak ada kategori yang dikecualikan." until the first change; React counts them at once.',
    apply: () => {
      document
        .querySelector('#management-settings-form input[data-category-id]')
        ?.dispatchEvent(new Event('change'))
    },
  },
]

/** Applies REFERENCE_ADJUSTMENTS to an Astro page (no-op elsewhere). */
export async function adjustReference(page: Page): Promise<void> {
  if (!page.url().startsWith(ASTRO)) return
  for (const adjustment of REFERENCE_ADJUSTMENTS) await page.evaluate(adjustment.apply)
}

/**
 * The hero illustration is React's own (migration doc §9.5, 7), so its drawing cannot be
 * compared. Empty it in both builds and level the two properties React overrides; its size and
 * everything around it are still compared exactly.
 */
export async function blankScene(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scene = document.querySelector<SVGElement>('.mosque-scene')
    if (!scene) throw new Error('No .mosque-scene')
    scene.replaceChildren()
    scene.style.opacity = '1'
    scene.style.right = '0'
  })
}

export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
  // No hover state: a hovered control can keep a composited layer whose neighbours then
  // render text with grayscale anti-aliasing in one build but not the other.
  await page.mouse.move(0, 0)
  // Two frames for layout, then until no scroll container moves for three frames in a row
  // (focus and smooth scrolling can still be moving the page when the click resolves).
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const positions = () =>
          [document.scrollingElement, ...document.querySelectorAll('dialog[open] *')]
            .filter((node): node is Element => node !== null && node.scrollTop > 0)
            .map((node) => node.scrollTop)
            .join(',') + `|${window.scrollY}`
        let last = ''
        let stable = 0
        const tick = () => {
          const now = positions()
          stable = now === last ? stable + 1 : 0
          last = now
          if (stable >= 3) resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(() => requestAnimationFrame(tick))
      }),
  )
}

export async function openPortal(
  browser: Browser,
  base: string,
  options: { view: string; theme: TTheme; width: number; role: TRole; height?: number },
): Promise<Page> {
  const { view, theme, width, role } = options
  const page = await browser.newPage({ viewport: { width, height: options.height ?? 900 } })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
  await stabilize(page, { theme })
  await mockApi(page, { role: 'admin' })
  if (role === 'admin') await seedAdminSession(page)
  await page.goto(`${base}/#${view}`)
  await page.waitForFunction(() => !document.querySelector('#data-status:not([hidden])'))
  if (role === 'admin') await expect(page.locator('#logout')).toBeVisible()
  await expect(page.locator(`#${view}`)).toBeVisible()
  await settle(page)
  await adjustReference(page)
  await blankScene(page)
  return page
}

/** Differences between the two pages under each root. */
export async function compareRoots(
  astro: Page,
  react: Page,
  roots: readonly string[],
): Promise<string[]> {
  const problems: string[] = []
  for (const root of roots) {
    problems.push(...diffSnapshots(await snapshot(astro, root), await snapshot(react, root)))
  }
  return problems
}

/** Writes the Astro screenshot as the baseline, then asserts the React page matches it. */
export async function compareScreenshots(
  astro: Page,
  react: Page,
  testInfo: TestInfo,
  name: string,
  options: { fullPage?: boolean } = {},
): Promise<void> {
  const fullPage = options.fullPage ?? true
  const astroShot = await astro.screenshot({ fullPage, animations: 'disabled', caret: 'hide' })
  await testInfo.attach('astro', { body: astroShot, contentType: 'image/png' })
  const fs = await import('node:fs/promises')
  const path = testInfo.snapshotPath(name, { kind: 'screenshot' })
  await fs.mkdir((await import('node:path')).dirname(path), { recursive: true })
  await fs.writeFile(path, astroShot)
  await expect(react).toHaveScreenshot(name, { fullPage, maxDiffPixelRatio: 0.001 })
}
