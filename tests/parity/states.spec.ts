// Parity of dialogs and interactive states: each scenario drives both builds the same way,
// then compares the affected roots (DOM + computed styles + geometry) and the viewport pixels.
import { expect, test, type Page } from '@playwright/test'
import {
  ASTRO,
  compareRoots,
  compareScreenshots,
  adjustReference,
  openPortal,
  REACT,
  settle,
  type TRole,
} from '../support/parity'

interface IScenario {
  name: string
  view: string
  role: TRole
  roots: string[]
  act: (page: Page) => Promise<void>
}

const managementRoots = ['#management-dialog', '#management-status']

async function openManagement(page: Page, selector: string) {
  await page.locator(selector).first().click()
  await expect(page.locator('#management-dialog')).toBeVisible()
  await expect(page.locator('#management-status')).not.toHaveText('Memuat pengaturan dan kategori…')
}

const SCENARIOS: IScenario[] = [
  {
    name: 'login-dialog',
    view: 'dashboard',
    role: 'anonymous',
    roots: ['#login-dialog'],
    act: async (page) => {
      await page.getByRole('button', { name: 'Masuk', exact: true }).click()
      await expect(page.locator('#login-dialog')).toBeVisible()
    },
  },
  {
    name: 'export-dialog',
    view: 'keuangan',
    role: 'anonymous',
    roots: ['#exd'],
    act: async (page) => {
      await page.locator('#finance-export').click()
      await expect(page.locator('#exd')).toBeVisible()
    },
  },
  {
    name: 'finance-empty-search',
    view: 'keuangan',
    role: 'anonymous',
    roots: ['#keuangan'],
    act: async (page) => {
      await page.locator('#finance-search').fill('tidak ada yang cocok')
      await expect(page.locator('#finance-rows')).toContainText(/Tidak ada|tidak ada/)
    },
  },
  {
    name: 'split-menu',
    view: 'keuangan',
    role: 'admin',
    roots: ['#keuangan'],
    act: async (page) => {
      await page.locator('#tx-split-toggle').click()
      await expect(page.locator('#tx-split-menu')).toBeVisible()
    },
  },
  {
    name: 'maklumat-dialog',
    view: 'khotib',
    role: 'admin',
    roots: ['#mkd'],
    act: async (page) => {
      await page.locator('#mk-open').click()
      await expect(page.locator('#mkd')).toBeVisible()
      await page.locator('#mk-fill').click()
      await page.locator('#mk-khatib').fill('Ust. Irfan')
      await page.locator('#mkg').click()
      await expect(page.locator('#mk-output')).not.toHaveValue('')
      await expect(page.locator('#mk-copy')).toBeEnabled()
    },
  },
  {
    name: 'editor-transaction-create',
    view: 'keuangan',
    role: 'admin',
    roots: managementRoots,
    act: (page) =>
      openManagement(
        page,
        '[data-management-collection="transactions"][data-management-action="create"]:visible',
      ),
  },
  {
    name: 'editor-kajian-edit',
    view: 'dashboard',
    role: 'admin',
    roots: managementRoots,
    act: (page) => openManagement(page, '#kj .kajian-card:has-text("Ust. Budi") button'),
  },
  {
    name: 'editor-khotib-edit',
    view: 'khotib',
    role: 'admin',
    roots: managementRoots,
    act: (page) =>
      openManagement(
        page,
        '[data-management-action="edit-khotib-date"][data-management-date="2026-11-20"]',
      ),
  },
  {
    name: 'editor-verse-edit',
    view: 'dashboard',
    role: 'admin',
    roots: managementRoots,
    act: (page) => openManagement(page, '[data-management-action="edit-current-verse"]'),
  },
  {
    name: 'settings-dialog',
    view: 'keuangan',
    role: 'admin',
    roots: managementRoots,
    act: (page) => openManagement(page, '[data-management-action="settings"]'),
  },
  {
    name: 'settings-add-category',
    view: 'keuangan',
    role: 'admin',
    roots: managementRoots,
    act: async (page) => {
      await openManagement(page, '[data-management-action="settings"]')
      await page.getByRole('button', { name: '+ Tambah kategori' }).click()
      await expect(page.locator('#management-dialog-title')).toHaveText('Tambah Kategori')
    },
  },
  {
    name: 'transaction-type-warning',
    view: 'keuangan',
    role: 'admin',
    roots: managementRoots,
    act: async (page) => {
      await openManagement(
        page,
        '[data-management-collection="transactions"][data-management-action="create"]:visible',
      )
      await page.locator('#management-field-category').selectOption('Infaq Jumat')
      await page.locator('#management-field-type').selectOption('out')
      await expect(page.locator('#management-error')).not.toBeEmpty()
    },
  },
  {
    name: 'logout-toast',
    view: 'dashboard',
    role: 'admin',
    roots: ['#toast-host', 'header.site-header', '#auth-status'],
    act: async (page) => {
      // Hold the toast: timers of 1 s or more never fire (same treatment in both builds).
      await page.evaluate(() => {
        const original = window.setTimeout
        window.setTimeout = ((handler: TimerHandler, timeout?: number, ...rest: unknown[]) =>
          (timeout ?? 0) >= 1000
            ? 0
            : original(handler, timeout, ...rest)) as typeof window.setTimeout
      })
      await page.locator('#logout').click()
      await expect(page.locator('#toast-host .toast-success')).toBeVisible()
    },
  },
]

for (const scenario of SCENARIOS) {
  for (const theme of ['light', 'dark'] as const) {
    for (const width of [390, 1280]) {
      test(`${scenario.name} · ${theme} · ${width}px`, async ({ browser }, testInfo) => {
        const options = { view: scenario.view, theme, width, role: scenario.role }
        const astro = await openPortal(browser, ASTRO, options)
        const react = await openPortal(browser, REACT, options)
        for (const page of [astro, react]) {
          await scenario.act(page)
          await settle(page)
          await adjustReference(page)
        }
        if (scenario.name === 'maklumat-dialog') {
          expect(await react.locator('#mk-output').inputValue()).toBe(
            await astro.locator('#mk-output').inputValue(),
          )
        }
        const problems = await compareRoots(astro, react, scenario.roots)
        expect(problems, problems.join('\n')).toEqual([])
        await compareScreenshots(astro, react, testInfo, `${scenario.name}-${theme}-${width}.png`, {
          fullPage: false,
        })
        await astro.close()
        await react.close()
      })
    }
  }
}
