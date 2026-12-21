// Port of the Astro tests/browser/management.spec.ts, plus the editor, delete, reconcile and
// settings-dialog behaviours added in P9 and the backend-parsed Excel import (P12, doc §8).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from '../support/mock-api'
import { choices, pick } from '../support/searchable'
import { signIn } from '../support/session'
import { stabilize } from '../support/stabilize'

test.beforeEach(async ({ page }) => {
  await stabilize(page)
})

const kajianRow = (
  id: number,
  date: string | null,
  speaker: string,
  topic: string,
  sort: number | null,
) => ({
  id,
  date,
  time_label: 'Ba’da Zuhur',
  speaker,
  topic,
  sort,
})

async function openSettings(page: Page) {
  await page.goto('/#keuangan')
  await signIn(page)
  await page.locator('[data-management-action="settings"]').click()
  await expect(page.locator('#management-settings-form')).toBeVisible()
}

test('a read-only signed-in user sees no CRUD controls', async ({ page }) => {
  await mockApi(page, { role: null })
  await page.goto('/#keuangan')
  await signIn(page)
  await expect(page.locator('#logout')).toBeVisible()
  await expect(
    page.locator(
      '[data-management-collection="transactions"][data-management-action="create"]:visible',
    ),
  ).toHaveCount(0)
  await expect(page.locator('[data-management-action="settings"]')).toBeHidden()
  await expect(page.locator('#pengelolaan')).toHaveCount(0)
})

test('an authorized manager creates a transaction from the finance section', async ({ page }) => {
  const api = await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  const createTransaction = page.getByRole('button', { name: 'Transaksi', exact: true })
  await expect(createTransaction).toBeVisible()
  await createTransaction.click()
  await expect(page.locator('#management-dialog')).toBeVisible()
  await expect(page.locator('#management-dialog-title')).toHaveText('Tambah Transaksi')
  await expect
    .poll(() =>
      page
        .locator('#management-fields')
        .evaluate(
          (element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
        ),
    )
    .toBe(1)
  await expect(page.locator('#management-field-status')).toHaveValue('published')
  await page.locator('#management-field-date').fill('2026-11-13')
  await page.locator('#management-field-type').selectOption('in')
  await page.locator('#management-field-via').selectOption('CASH')
  await pick(page.locator('#management-field-category'), 'Infaq Jumat')
  await page.locator('#management-field-description').fill('Infaq jamaah')
  await page.locator('#management-field-amount').fill('7777')
  await expect(page.locator('#management-field-amount')).toHaveValue('7.777')
  await page.locator('#management-field-amount').fill('9007199254740993')
  await expect(page.locator('#management-field-amount')).toHaveValue('9.007.199.254.740.993')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  await expect(page.locator('#management-status')).toHaveText('Transaksi berhasil disimpan.')
  await expect(page.locator('#finance-rows')).toContainText('Infaq jamaah')
  const created = api.requests.find(
    (request) => request.method === 'POST' && request.path === '/items/transactions',
  )
  expect(created?.body).toEqual({
    date: '2026-11-13',
    type: 'in',
    via: 'CASH',
    category: 'Infaq Jumat',
    description: 'Infaq jamaah',
    amount: '9007199254740993',
    status: 'published',
  })
})

test('changing the transaction type rebuilds the category options and warns about the old one', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  await page.getByRole('button', { name: 'Transaksi', exact: true }).click()
  const category = page.locator('#management-field-category')
  await pick(category, 'Infaq Jumat')
  await page.locator('#management-field-type').selectOption('out')
  await expect(category).toHaveValue('')
  await expect(category).toHaveAttribute('placeholder', 'Pilih kategori')
  await category.click()
  await expect(choices(category)).toHaveText(['Operasional', 'Kajian', 'Sarana', 'Pindah Buku'])
  await expect(page.locator('#management-error')).toHaveText(
    'Kategori lama tidak sesuai dengan jenis transaksi baru. Pilih kategori yang sesuai.',
  )
  await pick(category, 'Pindah Buku')
  await page.locator('#management-field-type').selectOption('in')
  await expect(category).toHaveValue('Pindah Buku')
})

test('finance settings and kajian CRUD open from their relevant sections', async ({ page }) => {
  const api = await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  await page.locator('[data-management-action="settings"]').click()
  await expect(page.locator('#management-settings-form')).toBeVisible()
  await expect(page.locator('#management-settings-form')).toContainText('Identitas Masjid')
  await page
    .locator('#management-settings-form')
    .getByRole('button', { name: 'Tutup', exact: true })
    .click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  await expect(page.locator('#management-dialog')).not.toHaveClass(/is-settings/)

  await page.goto('/#dashboard')
  const addKajian = page.locator(
    '[data-management-collection="kajian_schedules"][data-management-action="create"]',
  )
  await expect(addKajian).toBeVisible()
  await addKajian.click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Tambah Jadwal Kajian')
  await expect(page.locator('#management-field-date')).toHaveAttribute('type', 'date')
  await expect(page.locator('#management-field-time_label')).toHaveValue('Ba’da Zuhur')
  await page.locator('#management-field-date').fill('2026-12-07')
  await page.locator('#management-field-speaker').fill('Ustaz Ahmad')
  await page.locator('#management-field-topic').fill('Tafsir')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  const creates = api.requests.filter(
    (request) => request.method === 'POST' && request.path === '/items/kajian_schedules',
  )
  expect(creates).toHaveLength(1)
  expect(creates[0].body).toEqual({
    date: '2026-12-07',
    time_label: 'Ba’da Zuhur',
    speaker: 'Ustaz Ahmad',
    topic: 'Tafsir',
    sort: null,
  })
})

test('the dashboard lists only upcoming kajian dates in date order', async ({ page }) => {
  await mockApi(page, {
    rows: {
      kajian_schedules: [
        kajianRow(1, '2099-01-05', 'Ustaz A', 'Tema A', 2),
        { ...kajianRow(2, '2099-01-05', 'Ustaz B', 'Tema B', 1), time_label: 'Pagi' },
        kajianRow(3, '2099-02-01', 'Ustaz C', 'Tema C', null),
        kajianRow(4, '2000-01-01', 'Ustaz Lampau', 'Tema Lampau', 1),
      ],
    },
  })
  await page.goto('/#dashboard')
  const cards = page.locator('#kj .kajian-card')
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0)).toContainText('Ustaz B')
  await expect(cards.nth(1)).toContainText('Ustaz A')
  await expect(cards.nth(2)).toContainText('Ustaz C')
  await expect(cards.nth(0)).toContainText('Januari 2099')
  await expect(cards.nth(2)).toContainText('Februari 2099')
  await expect(page.locator('#kj')).toContainText('Tanggal')
  await expect(page.locator('#kj')).not.toContainText('Hari')
  await expect(page.locator('#kj')).not.toContainText('Tema Lampau')
})

test('an undated kajian row never blanks the dashboard and stays repairable for managers', async ({
  page,
}) => {
  const api = await mockApi(page, {
    rows: {
      kajian_schedules: [
        kajianRow(1, '2099-01-05', 'Ustaz Baru', 'Tema Baru', 1),
        kajianRow(2, null, 'Ustaz Lama', 'Tema Lama', 2),
      ],
    },
  })
  await page.goto('/#dashboard')
  await expect(page.locator('#data-status')).toBeHidden()
  const cards = page.locator('#kj .kajian-card')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText('Ustaz Baru')
  const undated = page.locator('#kj .kajian-card.is-undated')
  await expect(undated).toContainText('Ustaz Lama')
  await expect(undated).toContainText('Belum diisi')
  await expect(undated).toBeHidden()

  await signIn(page)
  await expect(undated).toBeVisible()
  await undated.getByRole('button', { name: 'Lengkapi' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Ubah Jadwal Kajian')
  await expect(page.locator('#management-field-date')).toHaveValue('')
  await page.locator('#management-field-date').fill('2099-03-01')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  expect(api.store.kajian_schedules[1]).toMatchObject({ id: 2, date: '2099-03-01' })
  await expect(page.locator('#kj .kajian-card.is-undated')).toHaveCount(0)
})

test('deleting an item asks for confirmation and refreshes the portal', async ({ page }) => {
  await mockApi(page)
  await page.goto('/#dashboard')
  await signIn(page)
  const card = page.locator('#kj .kajian-card', { hasText: 'Ust. Candra' })
  await card.getByRole('button', { name: 'Ubah' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Ubah Jadwal Kajian')
  const messages: string[] = []
  page.on('dialog', (dialog) => {
    messages.push(dialog.message())
    void dialog.accept()
  })
  await page.locator('#management-delete').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  expect(messages).toEqual(['Hapus jadwal kajian ini? Tindakan ini tidak dapat dibatalkan.'])
  await expect(page.locator('#management-status')).toHaveText('Jadwal Kajian berhasil dihapus.')
  await expect(card).toHaveCount(0)
})

test('a category still used by transactions cannot be deleted', async ({ page }) => {
  const api = await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  await page.locator('[data-management-action="settings"]').click()
  await page.getByRole('tab', { name: 'Kategori' }).click()
  page.on('dialog', (dialog) => void dialog.accept())
  await page
    .locator('.settings-category-row', { hasText: 'Infaq Jumat' })
    .getByRole('button', { name: 'Hapus' })
    .click()
  await expect(page.locator('#management-status')).toHaveText(
    'Kategori “Infaq Jumat” masih digunakan oleh 12 transaksi; penghapusan diblokir.',
  )
  await expect(page.locator('#management-status')).toHaveAttribute('role', 'alert')
  await expect(page.locator('#management-settings-error')).toContainText('penghapusan diblokir.')
  expect(api.requests.some((request) => request.method === 'DELETE')).toBe(false)
})

test('an unknown write outcome blocks retries until the latest data is checked', async ({
  page,
}) => {
  const api = await mockApi(page)
  await page.goto('/#dashboard')
  await signIn(page)
  api.failNext({ method: 'POST', path: '/items/kajian_schedules', status: 503, apply: true })
  await page
    .locator('[data-management-collection="kajian_schedules"][data-management-action="create"]')
    .click()
  await page.locator('#management-field-date').fill('2026-12-07')
  await page.locator('#management-field-speaker').fill('Ustaz Reko')
  await page.locator('#management-field-topic').fill('Rekonsiliasi')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-error')).toContainText(
    'Hasil penulisan belum dapat dipastikan.',
  )
  await expect(page.locator('#management-save')).toBeDisabled()
  const reconcile = page.locator('#management-reconcile-dialog')
  await expect(reconcile).toBeVisible()
  await reconcile.click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  await expect(page.locator('#management-status')).toHaveText(
    'Perubahan sudah tersimpan dan diverifikasi. Tidak perlu mengulangi.',
  )
  const lookup = api.requests.find(
    (request) =>
      request.method === 'GET' && request.path === '/items/kajian_schedules' && request.authorized,
  )
  expect(lookup).toBeTruthy()
  expect(api.store.kajian_schedules.filter((row) => row.speaker === 'Ustaz Reko')).toHaveLength(1)
})

test('khotib dates open the existing schedule or a new one for that Friday', async ({ page }) => {
  await mockApi(page, {
    rows: {
      khotib_schedules: [
        { id: 1, date: '2026-11-06', khotib_name: 'Ust. Fajar', notes: '' },
        { id: 2, date: '2026-11-13', khotib_name: 'Ust. Gilang', notes: 'Imam: Ust. Hasan' },
      ],
    },
  })
  await page.goto('/#khotib')
  await signIn(page)
  await page
    .locator('[data-management-action="edit-khotib-date"][data-management-date="2026-11-13"]')
    .click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Ubah Jadwal Khotib')
  await expect(page.locator('#management-field-khotib_name')).toHaveValue('Ust. Gilang')
  // Belum dijadwalkan + the five registered khotibs.
  await page.locator('#management-field-khotib_name').click()
  await expect(choices(page.locator('#management-field-khotib_name'))).toHaveCount(6)
  await page.keyboard.press('Escape')
  await page.locator('#management-dialog').getByRole('button', { name: 'Batal' }).click()
  await expect(page.locator('#management-dialog')).toBeHidden()

  await page
    .locator('[data-management-action="edit-khotib-date"][data-management-date="2026-11-20"]')
    .click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Tambah Jadwal Khotib')
  await expect(page.locator('#management-field-date')).toHaveValue('2026-11-20')
  await expect(page.locator('#management-field-khotib_name')).toHaveValue('')
})

test('a schedule keeps a khotib that is not registered', async ({ page }) => {
  const api = await mockApi(page, {
    rows: {
      khotib_schedules: [{ id: 1, date: '2026-11-13', khotib_name: 'Ust. Lama', notes: '' }],
    },
  })
  await page.goto('/#khotib')
  await signIn(page)
  await page
    .locator('[data-management-action="edit-khotib-date"][data-management-date="2026-11-13"]')
    .click()
  const name = page.locator('#management-field-khotib_name')
  await expect(name).toHaveValue('Ust. Lama (riwayat / di luar pilihan)')
  await page.locator('#management-field-notes').fill('Pengganti')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  expect(api.store.khotib_schedules[0]).toMatchObject({
    khotib_name: 'Ust. Lama',
    notes: 'Pengganti',
  })
})

async function openKhotibs(page: Page) {
  await page.goto('/#khotib')
  await expect(page.getByRole('button', { name: 'Kelola Khotib' })).toHaveCount(0)
  await signIn(page)
  await page.getByRole('button', { name: 'Kelola Khotib' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Kelola Khotib')
}

const khotibRow = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Daftar khotib' }).getByRole('listitem').filter({ hasText: name })

test('khotib create, rename and delete return to the list', async ({ page }) => {
  const api = await mockApi(page)
  await openKhotibs(page)
  await expect(khotibRow(page, 'Ust.')).toHaveCount(5)
  const notice = page.locator('#management-khotibs-notice')

  await page.getByRole('button', { name: '+ Tambah khotib' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Tambah Khotib')
  await page.locator('#management-dialog').getByRole('button', { name: 'Batal' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Kelola Khotib')
  await expect(page.getByRole('button', { name: '+ Tambah khotib' })).toBeFocused()

  await page.getByRole('button', { name: '+ Tambah khotib' }).click()
  await page.locator('#management-field-name').fill('Ust. Baru')
  await page.locator('#management-save').click()
  await expect(notice).toHaveText('Khotib berhasil disimpan.')
  await expect(khotibRow(page, 'Ust. Baru')).toContainText('Belum ada jadwal')

  // The new name reaches the schedule shown behind the dialog.
  await page.getByRole('button', { name: 'Ubah Ust. Gilang' }).click()
  await page.locator('#management-field-name').fill('Ust. Gilang Ramadhan')
  await page.locator('#management-save').click()
  await expect(khotibRow(page, 'Ust. Gilang Ramadhan')).toContainText('1 jadwal')
  await expect(page.locator('#kl')).toContainText('Ust. Gilang Ramadhan')

  let question = ''
  page.once('dialog', (dialog) => {
    question = dialog.message()
    void dialog.accept()
  })
  await page.getByRole('button', { name: 'Hapus Ust. Gilang Ramadhan' }).click()
  await expect(notice).toHaveText('Khotib berhasil dihapus.')
  await expect(khotibRow(page, 'Ust. Gilang Ramadhan')).toHaveCount(0)
  expect(question).toContain('1 jadwal yang memakai nama ini tidak berubah.')
  expect(api.store.khotib_schedules.map((row) => row.khotib_name)).toContain('Ust. Gilang Ramadhan')
})

test('a duplicate khotib name is refused in the editor', async ({ page }) => {
  const api = await mockApi(page)
  await openKhotibs(page)
  await page.getByRole('button', { name: '+ Tambah khotib' }).click()
  await page.locator('#management-field-name').fill('ust. fajar')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-error')).toHaveText('Khotib “ust. fajar” sudah terdaftar.')
  await expect(page.locator('#management-save')).toBeEnabled()
  expect(api.store.khotibs).toHaveLength(5)
})

test('an unknown khotib write can be checked without leaving the list', async ({ page }) => {
  const api = await mockApi(page)
  await openKhotibs(page)
  api.failNext({ method: 'POST', path: '/items/khotibs', status: 503, apply: true })
  await page.getByRole('button', { name: '+ Tambah khotib' }).click()
  await page.locator('#management-field-name').fill('Ust. Reko')
  await page.locator('#management-save').click()
  await page.locator('#management-reconcile-dialog').click()
  await expect(page.locator('#management-khotibs-notice')).toContainText('sudah tersimpan')
  await expect(khotibRow(page, 'Ust. Reko')).toHaveCount(1)

  api.failNext({
    method: 'DELETE',
    path: `/items/khotibs/${String(api.store.khotibs[5].id)}`,
    status: 503,
  })
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Hapus Ust. Reko' }).click()
  await expect(page.locator('#management-khotibs-error')).toContainText('Muat ulang data')
  await page
    .locator('#management-khotibs-host')
    .getByRole('button', { name: 'Periksa status terbaru' })
    .click()
  await expect(page.locator('#management-khotibs-notice')).toContainText('belum diterapkan')
  await expect(khotibRow(page, 'Ust. Reko')).toHaveCount(1)
})

test('the category tab summarizes exclusions and PATCH only the changed category', async ({
  page,
}) => {
  const api = await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  await page.locator('[data-management-action="settings"]').click()

  const form = page.locator('#management-settings-form')
  await expect(page.locator('#management-dialog')).toHaveClass(/is-settings/)
  await expect(form.getByRole('heading', { name: 'Identitas Masjid' })).toBeVisible()
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await expect(form.getByRole('heading', { name: 'Kategori transaksi' })).toBeVisible()
  await expect(form.locator('.settings-category-row')).toHaveCount(7)
  await expect(page.locator('#settings-excluded-count')).toHaveText(
    '2 dari 7 kategori dikecualikan.',
  )

  await form.getByRole('checkbox', { name: 'Infaq Jumat' }).check()
  await expect(page.locator('#settings-excluded-count')).toHaveText(
    '3 dari 7 kategori dikecualikan.',
  )
  await form.getByRole('button', { name: 'Kosongkan' }).click()
  await expect(page.locator('#settings-excluded-count')).toHaveText(
    'Tidak ada kategori yang dikecualikan.',
  )
  await form.getByRole('button', { name: 'Pilih semua' }).click()
  await expect(page.locator('#settings-excluded-count')).toHaveText(
    '7 dari 7 kategori dikecualikan.',
  )
  await form.getByRole('button', { name: 'Kosongkan' }).click()
  await form.getByRole('checkbox', { name: 'Saldo Awal' }).check()
  await form.getByRole('checkbox', { name: 'Pindah Buku' }).check()
  await form.getByRole('checkbox', { name: 'Infaq Jumat' }).check()

  await form.getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('#management-settings-notice')).toHaveText(
    'Pengaturan berhasil disimpan dan data terbaru telah dimuat.',
  )
  await expect(page.locator('#management-status')).toBeEmpty()
  const patches = api.requests.filter((request) => request.method === 'PATCH')
  expect(patches).toEqual([
    { method: 'PATCH', path: '/items/categories/2', authorized: true, body: { is_excluded: true } },
  ])
  await expect(page.getByRole('tab', { name: 'Kategori' })).toHaveAttribute('aria-selected', 'true')
  await expect(form.getByRole('checkbox', { name: 'Infaq Jumat' })).toBeChecked()
})

test('the settings loading message clears when loading ends or the dialog closes', async ({
  page,
}) => {
  const api = await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  const settings = page.locator('[data-management-action="settings"]')
  const status = page.locator('#management-status')
  await expect(settings).toBeVisible()

  // Hold one categories request (after `skip` others) so the message can be seen before it ends.
  let release = () => {}
  const hold = async (skip = 0) => {
    const held = new Promise<void>((resolve) => (release = resolve))
    let seen = 0
    await page.route(
      /\/items\/categories\?/,
      async (route) => {
        if (seen++ === skip) await held
        await route.fallback()
      },
      { times: skip + 1 },
    )
  }

  await hold()
  await settings.click()
  await expect(status).toHaveText('Memuat pengaturan dan kategori…')
  release()
  await expect(page.locator('#management-settings-form')).toBeVisible()
  await expect(status).toBeEmpty()

  // Closed while the form reloads after a save (the save itself reads the categories first).
  await hold(1)
  await page.locator('#management-settings-form').getByRole('button', { name: 'Simpan' }).click()
  await expect(status).toHaveText('Memuat pengaturan dan kategori…')
  await page.keyboard.press('Escape')
  await expect(page.locator('#management-dialog')).toBeHidden()
  release()
  await expect(status).toBeEmpty()

  api.failNext({ method: 'GET', path: '/items/categories', status: 500 })
  await settings.click()
  await expect(status).toContainText('Pengaturan gagal dimuat')
  await expect(status).toHaveAttribute('role', 'alert')
})

test('settings tabs show one panel at a time and follow the arrow keys', async ({ page }) => {
  await mockApi(page)
  await openSettings(page)
  const panels = page.locator('#management-settings-form [role="tabpanel"]:visible')
  await expect(panels).toHaveCount(1)
  await expect(page.locator('#settings-panel-profile')).toBeVisible()
  const height = (await page.locator('#management-dialog').boundingBox())!.height

  await page.getByRole('tab', { name: 'Waktu & Lokasi' }).click()
  await expect(panels).toHaveCount(1)
  await expect(page.locator('#settings-panel-time')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Kategori' })).toBeFocused()
  await expect(page.locator('#settings-panel-categories')).toBeVisible()
  expect((await page.locator('#management-dialog').boundingBox())!.height).toBe(height)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Profil' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.locator('#settings-panel-categories')).toBeVisible()
  await page.keyboard.press('Home')
  await expect(page.locator('#settings-panel-profile')).toBeVisible()

  // Reopening starts from the first tab.
  await page.keyboard.press('End')
  await page.keyboard.press('Escape')
  await expect(page.locator('#management-dialog')).toBeHidden()
  await page.locator('[data-management-action="settings"]').click()
  await expect(page.locator('#settings-panel-profile')).toBeVisible()
})

test('one save sends the edits of every settings tab', async ({ page }) => {
  const api = await mockApi(page)
  await openSettings(page)
  await page.getByLabel('Subjudul').fill('BPH Migas')
  await page.getByRole('tab', { name: 'Waktu & Lokasi' }).click()
  await page.getByLabel('Koreksi Tanggal Hijriyah (hari)').selectOption('1')
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await page.getByRole('checkbox', { name: 'Donasi' }).check()
  await page.locator('#management-settings-form').getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('#management-settings-notice')).toContainText('berhasil disimpan')
  expect(
    api.requests
      .filter((request) => request.method === 'PATCH')
      .map(({ path, body }) => [path, body]),
  ).toEqual([
    ['/items/categories/3', { is_excluded: true }],
    ['/items/app_settings', { mosque_subtitle: 'BPH Migas', hijri_offset: 1 }],
  ])
})

test('an invalid value in a hidden settings tab opens that tab', async ({ page }) => {
  const api = await mockApi(page)
  await openSettings(page)
  const save = page.locator('#management-settings-form').getByRole('button', { name: 'Simpan' })
  const latitude = page.getByLabel('Lintang Salat')
  await page.getByRole('tab', { name: 'Waktu & Lokasi' }).click()
  await latitude.fill('120')
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await save.click()
  await expect(latitude).toBeVisible()
  await expect(page.locator('#management-settings-error')).toHaveText(
    'Lintang Salat harus berada pada rentang -90 sampai 90.',
  )

  // Unparsable text is rejected by the browser itself, before the form is submitted.
  await latitude.fill('')
  await latitude.pressSequentially('-')
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await save.click()
  await expect(latitude).toBeVisible()
  await expect(latitude).toBeFocused()
  expect(api.requests.some((request) => request.method === 'PATCH')).toBe(false)
})

test('category create, edit and delete return to the category tab', async ({ page }) => {
  const api = await mockApi(page)
  await openSettings(page)
  page.on('dialog', (dialog) => void dialog.accept())
  const rows = page.locator('.settings-category-row')
  const panel = page.locator('#settings-panel-categories')
  const notice = page.locator('#management-settings-notice')
  await page.getByLabel('Subjudul').fill('Belum disimpan')
  await page.getByRole('tab', { name: 'Kategori' }).click()

  await page.getByRole('button', { name: '+ Tambah kategori' }).click()
  await page.locator('#management-field-name').fill('Wakaf')
  await page.locator('#management-field-type').selectOption('in')
  await page.locator('#management-save').click()
  await expect(notice).toHaveText('Kategori berhasil disimpan.')
  await expect(panel).toBeVisible()
  await expect(page.locator('#management-dialog-title')).toHaveText('Pengaturan')
  await expect(rows).toHaveCount(8)

  await page.getByRole('button', { name: 'Ubah Wakaf' }).click()
  await page.locator('#management-field-name').fill('Wakaf Tunai')
  await page.locator('#management-save').click()
  await expect(rows.filter({ hasText: 'Wakaf Tunai' })).toBeVisible()

  await page.getByRole('button', { name: 'Hapus Wakaf Tunai' }).click()
  await expect(notice).toHaveText('Kategori berhasil dihapus.')
  await expect(rows).toHaveCount(7)
  await expect(panel).toBeVisible()
  expect(api.store.categories).toHaveLength(7)

  await page.getByRole('tab', { name: 'Profil' }).click()
  await expect(page.getByLabel('Subjudul')).toHaveValue('Belum disimpan')
})

test('cancelling the category editor keeps unsaved settings', async ({ page }) => {
  await mockApi(page)
  await openSettings(page)
  await page.getByLabel('Subjudul').fill('Belum disimpan')
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await page.getByRole('checkbox', { name: 'Donasi' }).check()
  await page.getByRole('button', { name: 'Ubah Donasi' }).click()
  await page.locator('#management-form').getByRole('button', { name: 'Batal' }).click()
  await expect(page.locator('#settings-panel-categories')).toBeVisible()
  await expect(page.locator('#management-dialog-title')).toHaveText('Pengaturan')
  await expect(page.getByRole('checkbox', { name: 'Donasi' })).toBeChecked()
  await page.getByRole('tab', { name: 'Profil' }).click()
  await expect(page.getByLabel('Subjudul')).toHaveValue('Belum disimpan')
})

test('an exclusion saved in the editor is not undone by the next settings save', async ({
  page,
}) => {
  const api = await mockApi(page)
  await openSettings(page)
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await page.getByRole('checkbox', { name: 'Sarana' }).check()
  await page.getByRole('button', { name: 'Ubah Donasi' }).click()
  await page.locator('#management-field-is_excluded').selectOption('true')
  await page.locator('#management-save').click()
  await expect(page.locator('#management-settings-notice')).toHaveText(
    'Kategori berhasil disimpan.',
  )
  await expect(page.getByRole('checkbox', { name: 'Donasi' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Sarana' })).toBeChecked()
  await page.locator('#management-settings-form').getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('#management-settings-notice')).toContainText('Pengaturan berhasil')
  const excluded = api.store.categories.filter((row) => row.is_excluded).map((row) => row.name)
  expect(excluded).toEqual(['Saldo Awal', 'Donasi', 'Sarana', 'Pindah Buku'])
})

test('an unknown category write can be checked without leaving settings', async ({ page }) => {
  const api = await mockApi(page)
  await openSettings(page)
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await page.getByRole('button', { name: '+ Tambah kategori' }).click()
  await page.locator('#management-field-name').fill('Wakaf')
  await page.locator('#management-field-type').selectOption('in')
  api.failNext({ method: 'POST', path: '/items/categories', status: 503, apply: true })
  await page.locator('#management-save').click()
  await expect(page.locator('#management-error')).toContainText('belum dapat dipastikan')
  await page.locator('#management-form').getByRole('button', { name: 'Batal' }).click()
  const check = page
    .locator('#management-settings-form')
    .getByRole('button', { name: 'Periksa status terbaru' })
  await check.click()
  await expect(page.locator('#management-settings-notice')).toContainText(
    'Perubahan sudah tersimpan dan diverifikasi.',
  )
  await expect(check).toBeHidden()
  await expect(page.locator('.settings-category-row')).toHaveCount(8)
  expect(api.store.categories.filter((row) => row.name === 'Wakaf')).toHaveLength(1)
})

test('adding a category from settings keeps the wide dialog', async ({ page }) => {
  await mockApi(page)
  await page.goto('/#keuangan')
  await signIn(page)
  await page.locator('[data-management-action="settings"]').click()
  await page.getByRole('tab', { name: 'Kategori' }).click()
  await page.getByRole('button', { name: '+ Tambah kategori' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Tambah Kategori')
  await expect(page.locator('#management-editor-view')).toBeVisible()
  await expect(page.locator('#management-settings-host')).toBeHidden()
  await expect(page.locator('#management-dialog')).toHaveClass(/is-settings/)
  await page.keyboard.press('Escape')
  await expect(page.locator('#management-dialog')).toBeHidden()
  await expect(page.locator('#management-dialog')).not.toHaveClass(/is-settings/)
})

for (const width of [320, 390]) {
  test(`settings dialog fits a ${width}px viewport and keeps its actions reachable`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto('/#keuangan')
    await signIn(page)
    await page.setViewportSize({ width, height: 844 })
    await page.locator('[data-management-action="settings"]').click()

    const dialog = page.locator('#management-dialog')
    await expect(dialog).toBeVisible()
    const box = await dialog.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width).toBeLessThanOrEqual(width)
    expect(box!.x).toBeGreaterThanOrEqual(0)
    await expect(dialog.getByRole('button', { name: 'Tutup dialog' })).toBeVisible()
    for (const name of ['Profil', 'Waktu & Lokasi', 'Kategori']) {
      await dialog.getByRole('tab', { name }).click()
      const body = dialog.locator('.management-dialog-body')
      await body.evaluate((element) => element.scrollTo(0, element.scrollHeight))
      for (const tab of await dialog.getByRole('tab').all())
        await expect(tab).toBeInViewport({ ratio: 1 })
      await expect(
        page.locator('#management-settings-form').getByRole('button', { name: 'Simpan' }),
      ).toBeInViewport({ ratio: 1 })
      expect(await body.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      )
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)

    await dialog.getByRole('button', { name: 'Tutup dialog' }).click()
    await expect(dialog).toBeHidden()
  })
}

test('public finance pagination follows the server filter count', async ({ page }) => {
  const transactions = Array.from({ length: 30 }, (_, index) => {
    const id = 30 - index
    return {
      id,
      date: '2026-03-01',
      type: 'in',
      via: 'CASH',
      amount: String(id),
      category: 'Infaq Jumat',
      description: `Transaksi ${id}`,
      status: 'published',
    }
  })
  const api = await mockApi(page, { rows: { transactions } })
  await page.goto('/#keuangan')
  await page.locator('#finance-page-size').selectOption('25')
  await expect(page.locator('#finance-page')).toContainText('30 transaksi')
  await expect(page.locator('#finance-next')).toBeEnabled()
  await page.locator('#finance-next').click()
  await expect(page.locator('#finance-page')).toContainText('Halaman 2 dari 2')
  await expect(page.locator('#finance-rows')).toContainText('Transaksi 1')
  expect(
    api.requests.some((request) => request.path === '/items/transactions' && !request.authorized),
  ).toBe(true)
})

// ---------------------------------------------------------------------------
// Excel import (POST /items/transactions/import, parsed by the backend)
// ---------------------------------------------------------------------------

async function openImport(page: Page) {
  await page.goto('/#keuangan')
  await signIn(page)
  await page.locator('#tx-split-toggle').click()
  await page.getByRole('menuitem', { name: 'Impor Excel' }).click()
  await expect(page.locator('#management-dialog-title')).toHaveText('Impor Excel')
}

async function chooseWorkbook(page: Page, rows: Record<string, string>[]) {
  const xlsx = await import('@e965/xlsx')
  const workbook = xlsx.utils.book_new()
  xlsx.utils.book_append_sheet(workbook, xlsx.utils.json_to_sheet(rows), 'Rincian')
  const bytes = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' })
  await page.locator('#management-import-host input[type="file"]').setInputFiles({
    name: 'transaksi.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(bytes),
  })
}

const excelRow = (overrides: Record<string, string> = {}) => ({
  Tanggal: '2026-11-21',
  SOURCE: 'BRI',
  'Uang Masuk': '25000',
  'Uang Keluar': '0',
  Keterangan: 'Donasi Excel',
  Kategori: 'Infaq Jumat',
  ...overrides,
})

const importRequests = (api: Awaited<ReturnType<typeof mockApi>>) =>
  api.requests.filter((request) => request.path === '/items/transactions/import')

test('an authorized manager imports validated transactions from the reference workbook format', async ({
  page,
}) => {
  const api = await mockApi(page)
  await openImport(page)
  await chooseWorkbook(page, [excelRow()])
  await page.getByRole('button', { name: 'Validasi berkas' }).click()
  await expect(page.locator('#management-import-preview')).toHaveText(
    'Valid: 1 baris siap disimpan',
  )
  expect(api.store.transactions.some((row) => row.description === 'Donasi Excel')).toBe(false)
  await page.getByRole('button', { name: 'Simpan transaksi' }).click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  await expect(page.locator('#management-status')).toHaveText('1 transaksi berhasil diimpor.')
  await expect(page.locator('#finance-rows')).toContainText('Donasi Excel')
  const uploads = importRequests(api)
  expect(uploads.map((request) => (request.body as { fields: object }).fields)).toEqual([
    { dry_run: 'true', include_duplicates: 'false' },
    { dry_run: 'false', include_duplicates: 'false' },
  ])
  expect(uploads.every((request) => request.authorized)).toBe(true)
})

test('the import lists every invalid row reported by the backend and saves nothing', async ({
  page,
}) => {
  const api = await mockApi(page)
  await openImport(page)
  await chooseWorkbook(page, [
    excelRow({ Kategori: 'Zakat Fitrah' }),
    excelRow({ Kategori: 'Tidak Ada' }),
  ])
  await page.getByRole('button', { name: 'Simpan transaksi' }).click()
  const error = page.locator('#management-import-error')
  await expect(error).toContainText('Baris 2: Kategori "Zakat Fitrah" tidak terdaftar.')
  await expect(error).toContainText('Baris 3: Kategori "Tidak Ada" tidak terdaftar.')
  await expect(page.locator('#management-import-preview')).toHaveText('')
  await expect(page.locator('#management-dialog')).toBeVisible()
  expect(importRequests(api)).toHaveLength(1)
  expect(api.store.transactions.some((row) => row.description === 'Donasi Excel')).toBe(false)
})

test('duplicates are reported and saved only when the manager includes them', async ({ page }) => {
  const api = await mockApi(page)
  await openImport(page)
  await chooseWorkbook(page, [
    excelRow({
      Tanggal: '2025-06-06',
      SOURCE: 'CASH',
      'Uang Masuk': '2.150.000',
      Keterangan: 'Kotak infaq Jumat',
    }),
    excelRow(),
  ])
  await page.getByRole('button', { name: 'Simpan transaksi' }).click()
  await expect(page.locator('#management-import-preview')).toHaveText(
    'Valid: 2 baris terbaca (1 baru, 1 duplikat).',
  )
  const dupes = page.locator('#management-import-dupes')
  await expect(dupes).toContainText(
    'Peringatan: ditemukan 1 transaksi duplikat yang sudah ada di data.',
  )
  await expect(dupes.locator('li')).toHaveText([
    'Baris 2: 2025-06-06 · CASH · Infaq Jumat · Masuk Rp 2.150.000 · Kotak infaq Jumat',
  ])
  // Saving stopped after validation so the duplicate decision could be made.
  expect(importRequests(api)).toHaveLength(1)
  await dupes.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Simpan transaksi' }).click()
  await expect(page.locator('#management-status')).toHaveText('2 transaksi berhasil diimpor.')
  const commit = importRequests(api)[1]
  expect((commit.body as { fields: object }).fields).toEqual({
    dry_run: 'false',
    include_duplicates: 'true',
  })
  expect(
    api.store.transactions.filter((row) => row.description === 'Kotak infaq Jumat'),
  ).toHaveLength(2)
})

test('an import with an unknown outcome is verified with a dry run of the same file', async ({
  page,
}) => {
  const api = await mockApi(page)
  await openImport(page)
  await chooseWorkbook(page, [excelRow()])
  await page.getByRole('button', { name: 'Validasi berkas' }).click()
  await expect(page.locator('#management-import-preview')).toHaveText(
    'Valid: 1 baris siap disimpan',
  )
  api.failNext({ method: 'POST', path: '/items/transactions/import', status: 503, apply: true })
  await page.getByRole('button', { name: 'Simpan transaksi' }).click()
  await expect(page.locator('#management-import-error')).toContainText(
    'Hasil impor belum dapat dipastikan.',
  )
  await expect(page.getByRole('button', { name: 'Simpan transaksi' })).toBeDisabled()
  const check = page.getByRole('button', { name: 'Periksa status terbaru' })
  await expect(check).toBeVisible()
  await check.click()
  await expect(page.locator('#management-dialog')).toBeHidden()
  await expect(page.locator('#management-status')).toHaveText(
    'Impor sudah tersimpan dan diverifikasi. Tidak perlu mengulangi.',
  )
  expect(api.store.transactions.filter((row) => row.description === 'Donasi Excel')).toHaveLength(1)
})

test('the import dialog offers the example workbook for download', async ({ page }) => {
  await mockApi(page)
  await openImport(page)
  const link = page.locator('#management-import-template')
  await expect(link).toHaveText('Unduh template')
  await expect(link).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  expect(download.suggestedFilename()).toBe('Template Impor Keuangan.xlsx')
  const xlsx = await import('@e965/xlsx')
  const path = await download.path()
  const workbook = xlsx.read(await (await import('node:fs/promises')).readFile(path))
  expect(workbook.SheetNames[0]).toBe('Rincian')
  const rows = xlsx.utils.sheet_to_json<unknown[]>(workbook.Sheets.Rincian, { header: 1 })
  expect(rows[1]).toEqual([
    'TANGGAL',
    'SOURCE',
    'KATEGORI',
    'UANG MASUK',
    'UANG KELUAR',
    'KETERANGAN',
    undefined,
    'DAFTAR KATEGORI',
    'JENIS',
  ])
})
