// Port of the Astro tests/browser/auth.spec.ts against the Go-shaped mock API.
import { expect, test } from '@playwright/test'
import { mockApi } from '../support/mock-api'
import { signIn } from '../support/session'

test('public views stay public, sign-in unlocks only announcement, and reload keeps the session', async ({
  page,
}) => {
  const api = await mockApi(page, { role: null })
  await page.goto('/')
  await expect(page.locator('#dashboard')).toBeVisible()
  await expect(page.locator('#data-status')).toBeHidden()
  await page.getByRole('link', { name: 'Keuangan' }).click()
  await expect(page.locator('#keuangan')).toBeVisible()
  await expect(page.locator('#finance-export')).toBeVisible()
  await page.getByRole('link', { name: 'Khotib' }).click()
  await expect(page.locator('#khotib')).toBeVisible()
  await expect(page.locator('#mk-open')).toBeHidden()
  await signIn(page)
  await expect(page.locator('#auth-user')).toHaveText('admin@example.test')
  expect(api.requests.find((request) => request.path === '/auth/login')?.body).toEqual({
    email: 'admin@example.test',
    password: 'test-password',
    mode: 'json',
  })
  await expect(page.locator('#mk-open')).toBeVisible()
  await expect(page.locator('[data-management-action="settings"]')).toBeHidden()
  await expect(page.locator('#pengelolaan')).toHaveCount(0)
  await page.locator('#mk-open').click()
  await expect(page.locator('#mkd')).toBeVisible()
  const stored = await page.evaluate(() => ({
    local: JSON.stringify({ ...localStorage }),
    session: JSON.stringify({ ...sessionStorage }),
  }))
  expect(stored.local).not.toContain('access-one')
  expect(stored.local).not.toContain('refresh-one')
  expect(stored.session).toContain('access-one')
  await page.reload()
  await expect(page.locator('#auth-user')).toHaveText('admin@example.test')
  await expect(page.locator('#login-open')).toBeHidden()
  await expect(page.locator('#mk-open')).toBeVisible()
  await expect(page.locator('#khotib')).toBeVisible()
})

test('invalid login displays an error and clears the password', async ({ page }) => {
  await mockApi(page, { invalidLogin: true })
  await page.goto('/')
  await signIn(page)
  await expect(page.locator('#login-status')).toContainText('Email atau kata sandi tidak valid')
  await expect(page.getByLabel('Kata sandi')).toHaveValue('')
  await expect(page.locator('#logout')).toBeHidden()
})

test('server logout failure clears the local session and is visible', async ({ page }) => {
  const api = await mockApi(page, { logoutFailure: true })
  await page.goto('/')
  await signIn(page)
  await expect(page.locator('#logout')).toBeVisible()
  await page.locator('#logout').click()
  await expect(page.locator('#toast-host .toast-error')).toContainText(
    'logout pada server tidak dapat dipastikan',
  )
  expect(api.requests.find((request) => request.path === '/auth/logout')?.body).toEqual({
    refresh_token: 'refresh-one',
    mode: 'json',
  })
  await expect(page.locator('#auth-status')).toBeEmpty()
  await expect(page.locator('#login-open')).toBeVisible()
  await expect(page.locator('#mk-open')).toBeHidden()
})

test('logout success is announced with a toast', async ({ page }) => {
  await mockApi(page)
  await page.goto('/')
  await signIn(page)
  await expect(page.locator('#logout')).toBeVisible()
  await page.locator('#logout').click()
  await expect(page.locator('#toast-host .toast-success')).toContainText('Anda telah keluar.')
  await expect(page.locator('#auth-status')).toBeEmpty()
  await expect(page.locator('#login-open')).toBeVisible()
})
