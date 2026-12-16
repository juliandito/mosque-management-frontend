// Parity gate: the React build must match the Astro build node-for-node (structure, text,
// computed styles, geometry) and pixel-for-pixel, for every ported view/theme/width/role.
import { expect, test, type Page } from '@playwright/test'
import { diffSnapshots, snapshot } from '../support/dom-snapshot'
import { ASTRO, compareRoots, compareScreenshots, openPortal, REACT } from '../support/parity'

/** Views whose React port has landed. Extend as each phase lands. */
const VIEWS = (process.env.PARITY_VIEWS ?? 'dashboard,keuangan,khotib,infaq').split(',')
const THEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1280] as const
const ROLES = ['anonymous', 'admin'] as const

/** The shell (header, status line, toasts, nav) is compared on every view. */
const SHELL_ROOTS = ['header.site-header', '#auth-status', '#toast-host', 'nav.bottom-nav']

function footerSelector(page: Page): Promise<string> {
  return page.evaluate(() =>
    document.querySelector('body > footer') ? 'body > footer' : '#root > footer',
  )
}

for (const view of VIEWS) {
  for (const role of ROLES) {
    for (const theme of THEMES) {
      for (const width of WIDTHS) {
        test(`${view} · ${role} · ${theme} · ${width}px`, async ({ browser }, testInfo) => {
          const options = { view, theme, width, role }
          const astro = await openPortal(browser, ASTRO, options)
          const react = await openPortal(browser, REACT, options)
          const problems = await compareRoots(astro, react, [...SHELL_ROOTS, `#${view}`])
          // Footer: same node, different parent path (body vs #root, which is display: contents).
          problems.push(
            ...diffSnapshots(
              await snapshot(astro, await footerSelector(astro)),
              await snapshot(react, await footerSelector(react)),
            ).filter((line) => !line.includes('structure differs')),
          )
          expect(problems, problems.join('\n')).toEqual([])
          await compareScreenshots(astro, react, testInfo, `${view}-${role}-${theme}-${width}.png`)
          await astro.close()
          await react.close()
        })
      }
    }
  }
}
