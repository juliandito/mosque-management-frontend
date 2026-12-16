// Shared page setup for deterministic comparisons: frozen time, no web fonts, no motion.
import type { Page } from '@playwright/test'
import { FROZEN_NOW } from './fixture-data'

export async function stabilize(
  page: Page,
  options: { theme?: 'light' | 'dark' } = {},
): Promise<void> {
  await page.clock.setFixedTime(new Date(FROZEN_NOW))
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: options.theme ?? 'light' })
  await page.addInitScript((theme) => {
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* ignore */
    }
    const style = () => {
      const node = document.createElement('style')
      node.textContent =
        '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
      document.head.append(node)
    }
    if (document.head) style()
    else document.addEventListener('DOMContentLoaded', style)
  }, options.theme ?? 'light')
}
