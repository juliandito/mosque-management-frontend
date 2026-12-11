// Sign-in helpers for browser specs.
import type { Page } from '@playwright/test'

/** Signs in through the login dialog (credentials are accepted by mock-api). */
export async function signIn(page: Page, email = 'admin@example.test'): Promise<void> {
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Kata sandi').fill('test-password')
  await page.locator('#login-form').getByRole('button', { name: 'Masuk' }).click()
}

/** Starts the page with a stored admin session (as after a reload). */
export async function seedAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      'alhakam.session.v1',
      JSON.stringify({
        accessToken: 'access-one',
        refreshToken: 'refresh-one',
        expiresAt: Date.now() + 900_000,
        user: { id: 'admin-user', email: 'admin@example.test', role: 'admin' },
      }),
    )
  })
}
