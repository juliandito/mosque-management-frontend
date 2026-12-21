// "Pengguna": account management, for admins only.
import { expect, test, type Page } from '@playwright/test'
import { mockApi, type IMockApiOptions } from '../support/mock-api'
import { seedAdminSession, signIn } from '../support/session'

const nav = (page: Page) => page.getByRole('navigation', { name: 'Navigasi utama' })
const row = (page: Page, text: string) => page.locator('.user-row', { hasText: text })
const dialog = (page: Page) => page.locator('#user-dialog')
const confirmation = (page: Page) => page.getByRole('alertdialog')
const toast = (page: Page, kind = 'success') => page.locator(`#toast-host .toast-${kind}`)

async function openAsAdmin(page: Page, options: IMockApiOptions = {}) {
  await seedAdminSession(page)
  const api = await mockApi(page, options)
  await page.goto('/pengguna')
  await expect(page.locator('.user-row')).toHaveCount(3)
  const writes = () =>
    api.requests
      .filter((request) => request.path.startsWith('/users') && request.method !== 'GET')
      .map(({ method, path, body }) => ({ method, path, body }))
  return { api, writes }
}

test('the menu appears when an admin signs in and goes away on sign-out', async ({ page }) => {
  await mockApi(page)
  await page.goto('/dashboard')
  await expect(nav(page).getByRole('link')).toHaveCount(4)
  await signIn(page)
  await nav(page).getByRole('link', { name: 'Pengguna' }).click()
  await expect(page).toHaveURL(/\/pengguna$/)
  await expect(row(page, 'Bendahara')).toBeVisible()

  await page.locator('#logout').click()
  await expect(page.locator('#pengguna')).toContainText('Halaman ini khusus admin')
  await expect(page.locator('.user-row')).toHaveCount(0)
  await expect(nav(page).getByRole('link', { name: 'Pengguna' })).toHaveCount(0)
})

for (const visitor of ['anonymous', 'staff'] as const) {
  test(`${visitor} opening /pengguna gets no menu and no account data`, async ({ page }) => {
    if (visitor === 'staff') await seedAdminSession(page)
    const api = await mockApi(page, { role: 'staff' })
    await page.goto('/pengguna')
    if (visitor === 'staff') await expect(page.locator('#logout')).toBeVisible()
    await expect(page.locator('#pengguna')).toContainText('Halaman ini khusus admin')
    await expect(nav(page).getByRole('link')).toHaveCount(4)
    expect(api.requests.filter((request) => /^\/users(?!\/me)/.test(request.path))).toEqual([])
  })
}

test('an admin stays on the page after a reload', async ({ page }) => {
  await openAsAdmin(page)
  await page.reload()
  await expect(page.locator('.user-row')).toHaveCount(3)
  await expect(page).toHaveURL(/\/pengguna$/)
})

test('creates another admin, after refusing a short password and a used email', async ({
  page,
}) => {
  const { writes } = await openAsAdmin(page)
  await page.getByRole('button', { name: '+ Tambah pengguna' }).click()
  await dialog(page).getByLabel('Nama (opsional)').fill('Sekretaris')
  await dialog(page).getByLabel('Email').fill('Bendahara@example.test')
  await dialog(page).getByLabel('Peran').selectOption('admin')
  await dialog(page).getByLabel('Kata sandi', { exact: true }).fill('pendek')
  await dialog(page).getByRole('button', { name: 'Tambah' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Kata sandi minimal 8 karakter.')
  expect(writes()).toEqual([])

  await dialog(page).getByLabel('Kata sandi', { exact: true }).fill('rahasia-baru')
  await dialog(page).getByRole('button', { name: 'Tambah' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Email ini sudah dipakai pengguna lain.')

  await dialog(page).getByLabel('Email').fill('sekretaris@example.test')
  await dialog(page).getByRole('button', { name: 'Tambah' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(toast(page)).toContainText('sekretaris@example.test ditambahkan')
  await expect(row(page, 'Sekretaris').locator('.chip')).toHaveText('Admin')
  expect(writes().at(-1)).toEqual({
    method: 'POST',
    path: '/users',
    body: {
      email: 'sekretaris@example.test',
      name: 'Sekretaris',
      role: 'admin',
      password: 'rahasia-baru',
    },
  })
})

test('edits only what changed, including the role', async ({ page }) => {
  const { writes } = await openAsAdmin(page)
  await page.getByRole('button', { name: 'Ubah Bendahara' }).click()
  await dialog(page).getByLabel('Peran').selectOption('admin')
  await dialog(page).getByRole('button', { name: 'Simpan' }).click()
  await expect(row(page, 'Bendahara').locator('.chip')).toHaveText('Admin')
  expect(writes()).toEqual([
    { method: 'PATCH', path: '/users/staff-user', body: { role: 'admin' } },
  ])
})

test('resets a password after both entries match', async ({ page }) => {
  const { writes } = await openAsAdmin(page)
  await page.getByRole('button', { name: 'Atur ulang kata sandi Bendahara' }).click()
  await expect(dialog(page)).toContainText('akan keluar dari semua perangkat')
  const password = dialog(page).getByLabel('Kata sandi baru', { exact: true })
  const repeat = dialog(page).getByLabel('Ulangi kata sandi baru')
  await password.fill('rahasia-baru')
  await repeat.fill('rahasia-lain')
  await dialog(page).getByLabel('Tampilkan kata sandi').check()
  await expect(password).toHaveAttribute('type', 'text')
  await dialog(page).getByRole('button', { name: 'Simpan kata sandi' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Kedua kata sandi tidak sama.')
  await repeat.fill('rahasia-baru')
  await dialog(page).getByRole('button', { name: 'Simpan kata sandi' }).click()
  await expect(toast(page)).toContainText('Bendahara (bendahara@example.test) telah diatur ulang')
  expect(writes()).toEqual([
    { method: 'PATCH', path: '/users/staff-user', body: { password: 'rahasia-baru' } },
  ])
  await expect(page.locator('#logout')).toBeVisible()
})

test('deactivates, reactivates and deletes only after confirmation', async ({ page }) => {
  const { writes } = await openAsAdmin(page)
  const remove = page.getByRole('button', { name: 'Hapus Bendahara' })
  await remove.click()
  await expect(confirmation(page)).toHaveAccessibleName('Hapus pengguna?')
  await expect(confirmation(page)).toHaveAccessibleDescription(
    /Bendahara \(bendahara@example\.test\) akan dihapus secara permanen/,
  )
  // The safe button has the focus; cancelling either way returns it to the row.
  await expect(confirmation(page).getByRole('button', { name: 'Batal' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(confirmation(page)).toHaveCount(0)
  await expect(remove).toBeFocused()
  await remove.click()
  await page.keyboard.press('Escape')
  await expect(confirmation(page)).toHaveCount(0)
  await expect(remove).toBeFocused()
  expect(writes()).toEqual([])

  await page.getByRole('button', { name: 'Nonaktifkan Bendahara' }).click()
  await confirmation(page).getByRole('button', { name: 'Nonaktifkan' }).click()
  await expect(row(page, 'Bendahara')).toContainText('Nonaktif')
  await page.getByRole('button', { name: 'Aktifkan Bendahara', exact: true }).click()
  await confirmation(page).getByRole('button', { name: 'Aktifkan' }).click()
  await expect(page.getByRole('button', { name: 'Nonaktifkan Bendahara' })).toBeEnabled()
  await remove.click()
  await confirmation(page).getByRole('button', { name: 'Hapus' }).click()
  await expect(row(page, 'Bendahara')).toHaveCount(0)
  expect(writes()).toEqual([
    { method: 'PATCH', path: '/users/staff-user', body: { is_active: false } },
    { method: 'PATCH', path: '/users/staff-user', body: { is_active: true } },
    { method: 'DELETE', path: '/users/staff-user', body: undefined },
  ])
})

test('leaving the page cancels an open confirmation', async ({ page }) => {
  await seedAdminSession(page)
  const api = await mockApi(page)
  await page.goto('/dashboard')
  await nav(page).getByRole('link', { name: 'Pengguna' }).click()
  await page.getByRole('button', { name: 'Hapus Bendahara' }).click()
  await expect(confirmation(page)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(confirmation(page)).toHaveCount(0)
  expect(api.requests.filter((request) => request.method === 'DELETE')).toEqual([])
})

for (const width of [320, 390]) {
  test(`the confirmation fits a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 })
    await openAsAdmin(page)
    await page.getByRole('button', { name: 'Hapus Bendahara' }).click()
    const box = (await confirmation(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(
      await confirmation(page).evaluate((item) => item.scrollWidth - item.clientWidth),
    ).toBeLessThanOrEqual(0)
  })
}

test('your own account keeps its role and cannot be removed; its email updates the header', async ({
  page,
}) => {
  const { writes } = await openAsAdmin(page)
  const own = row(page, 'Ketua DKM')
  await expect(own).toContainText('Anda')
  await expect(own.getByRole('button')).toHaveText(['Ubah', 'Atur ulang kata sandi'])
  await own.getByRole('button', { name: 'Ubah' }).click()
  await expect(dialog(page).getByLabel('Peran')).toHaveCount(0)
  await dialog(page).getByLabel('Email').fill('ketua@example.test')
  await dialog(page).getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('#auth-user')).toHaveText('ketua@example.test')
  expect(writes()).toEqual([
    { method: 'PATCH', path: '/users/admin-user', body: { email: 'ketua@example.test' } },
  ])
})

test('resetting your own password signs you out with an explanation', async ({ page }) => {
  await openAsAdmin(page)
  await page.getByRole('button', { name: 'Atur ulang kata sandi Ketua DKM' }).click()
  await dialog(page).getByLabel('Kata sandi baru', { exact: true }).fill('rahasia-baru')
  await dialog(page).getByLabel('Ulangi kata sandi baru').fill('rahasia-baru')
  await dialog(page).getByRole('button', { name: 'Simpan kata sandi' }).click()
  await expect(page.locator('#login-open')).toBeVisible()
  await expect(toast(page)).toContainText('masuk kembali dengan kata sandi baru')
})

test('an uncertain write reloads the list and asks to check it', async ({ page }) => {
  const { api } = await openAsAdmin(page)
  api.failNext({ method: 'DELETE', path: '/users/staff-user', status: 500, apply: true })
  await page.getByRole('button', { name: 'Hapus Bendahara' }).click()
  await confirmation(page).getByRole('button', { name: 'Hapus' }).click()
  await expect(toast(page, 'error')).toContainText('Periksa daftar sebelum mengulangi')
  await expect(row(page, 'Bendahara')).toHaveCount(0)
})

test('a failed load can be retried', async ({ page }) => {
  await seedAdminSession(page)
  const api = await mockApi(page)
  api.failNext({ method: 'GET', path: '/users', status: 500 })
  await page.goto('/pengguna')
  await page.locator('.user-load-error').getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.locator('.user-row')).toHaveCount(3)
  await expect(page.locator('.user-load-error')).toHaveCount(0)
})
