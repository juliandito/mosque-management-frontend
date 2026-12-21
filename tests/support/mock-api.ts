// In-memory stand-in for the Go backend (Directus-shaped envelopes), served through page.route.
import type { Page, Route } from '@playwright/test'
import * as data from './fixture-data'

export const API_ORIGIN = 'http://127.0.0.1:8080'

type Row = Record<string, unknown>

export interface IMockApiOptions {
  role?: 'admin' | 'staff' | null
  /** Store the draft transaction (Go returns drafts to authenticated reads only). */
  drafts?: boolean
  /** Rows to use instead of the fixture data, per collection. */
  rows?: Partial<Record<string, Row[]>>
  invalidLogin?: boolean
  logoutFailure?: boolean
}

export interface IMockFailure {
  method: string
  path: string
  status: number
  /** Apply the write before failing (an "unknown outcome": the server did it, the client cannot tell). */
  apply?: boolean
}

export interface IMockApi {
  requests: { method: string; path: string; authorized: boolean; body: unknown }[]
  store: Record<string, Row[]>
  /** Fail the next request matching method + exact path, once. */
  failNext: (failure: IMockFailure) => void
}

const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'en', { numeric: true })
}

function applyQuery(rows: Row[], url: URL): { data: Row[]; filterCount: number } {
  let result = [...rows]
  for (const [key, value] of url.searchParams) {
    const match = /^filter\[(\w+)\]\[(\w+)\]$/.exec(key)
    if (!match) continue
    const [, field, op] = match
    result = result.filter((row) => {
      const cell = row[field]
      if (op === '_eq') return String(cell) === value
      if (op === '_neq') return String(cell) !== value
      if (op === '_gte') return cell !== null && String(cell) >= value
      if (op === '_lte') return cell !== null && String(cell) <= value
      if (op === '_icontains')
        return String(cell ?? '')
          .toLowerCase()
          .includes(value.toLowerCase())
      if (op === '_contains') return String(cell ?? '').includes(value)
      throw new Error(`Unsupported operator ${op}`)
    })
  }
  const sort = (url.searchParams.get('sort') ?? 'id').split(',').filter(Boolean)
  result.sort((a, b) => {
    for (const key of sort) {
      const desc = key.startsWith('-')
      const field = key.replace(/^-/, '')
      const diff = compare(a[field], b[field])
      if (diff) return desc ? -diff : diff
    }
    return 0
  })
  const filterCount = result.length
  const limit = Number(url.searchParams.get('limit') ?? 100)
  const page = Number(url.searchParams.get('page') ?? 1)
  return { data: result.slice((page - 1) * limit, page * limit), filterCount }
}

// ---------------------------------------------------------------------------
// Excel import (POST /items/transactions/import): a small stand-in for the Go parser that
// reads the uploaded workbook with @e965/xlsx. Header row 1 of `Rincian` (else the first
// sheet), ISO dates, digit amounts; unknown categories are 422 row errors.
// ---------------------------------------------------------------------------

export interface IMultipartBody {
  fields: Record<string, string>
  file?: { name: string; bytes: Buffer }
}

function parseMultipart(buffer: Buffer, contentType: string): IMultipartBody {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType)
  const result: IMultipartBody = { fields: {} }
  if (!boundary) return result
  const raw = buffer.toString('latin1')
  for (const part of raw.split(`--${boundary[1] ?? boundary[2]}`)) {
    const end = part.indexOf('\r\n\r\n')
    if (end < 0) continue
    const head = part.slice(0, end)
    const content = part.slice(end + 4).replace(/\r\n$/, '')
    const name = /name="([^"]*)"/.exec(head)?.[1]
    if (!name) continue
    const filename = /filename="([^"]*)"/.exec(head)?.[1]
    if (filename !== undefined)
      result.file = { name: filename, bytes: Buffer.from(content, 'latin1') }
    else result.fields[name] = Buffer.from(content, 'latin1').toString('utf8')
  }
  return result
}

const importKey = (row: Row) =>
  [
    String(row.date).slice(0, 10),
    String(row.type).toLowerCase(),
    String(row.via).toUpperCase(),
    String(row.category).toLowerCase(),
    String(row.amount),
    String(row.description).trim().toLowerCase(),
  ].join('\u0000')

type TMockImportOutcome =
  { data: Row; save: Row[] } | { status: number; errors: { message: string; extensions: Row }[] }

async function mockImport(
  form: IMultipartBody,
  transactions: Row[],
  categories: Row[],
): Promise<TMockImportOutcome> {
  const fileError = (message: string) => ({
    status: 400,
    errors: [{ message, extensions: { code: 'IMPORT_INVALID_FILE' } }],
  })
  if (!form.file) return fileError('Pilih berkas Excel terlebih dahulu.')
  const xlsx = await import('@e965/xlsx')
  const workbook = xlsx.read(form.file.bytes, { type: 'buffer' })
  const sheet = workbook.Sheets.Rincian ?? workbook.Sheets[workbook.SheetNames[0]]
  const records = xlsx.utils.sheet_to_json<Row>(sheet, { defval: '' })
  const upper = (row: Row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toUpperCase(), value]))
  const rows: (Row & { line: number })[] = []
  const errors: { message: string; extensions: Row }[] = []
  records.forEach((record, index) => {
    const cells = upper(record)
    if (!String(cells.TANGGAL ?? '').trim()) return
    const line = index + 2
    const income = Number(String(cells['UANG MASUK'] || 0).replace(/[.,\s]/g, ''))
    const expense = Number(String(cells['UANG KELUAR'] || 0).replace(/[.,\s]/g, ''))
    const type = income > 0 ? 'in' : 'out'
    const name = String(cells.KATEGORI ?? '').trim()
    const category = categories.find(
      (item) => String(item.name).toLowerCase() === name.toLowerCase(),
    )
    if (!category) {
      errors.push({
        message: `Baris ${line}: Kategori "${name}" tidak terdaftar.`,
        extensions: { code: 'IMPORT_INVALID_ROWS', field: 'category', line },
      })
      return
    }
    rows.push({
      line,
      date: String(cells.TANGGAL),
      type,
      via: String(cells.SOURCE ?? cells.VIA).toUpperCase(),
      category: category.name,
      description: String(cells.KETERANGAN).trim(),
      amount: String(income || expense),
    })
  })
  if (errors.length) return { status: 422, errors }
  if (!rows.length) return fileError('Lembar kerja tidak berisi transaksi.')
  const existing = new Set(transactions.map(importKey))
  const seen = new Set<string>()
  const duplicateRows: Row[] = []
  const save: Row[] = []
  const includeDuplicates = form.fields.include_duplicates === 'true'
  for (const { line, ...row } of rows) {
    const key = importKey(row)
    const reason = existing.has(key) ? 'existing' : seen.has(key) ? 'file' : ''
    seen.add(key)
    if (reason) duplicateRows.push({ line, ...row, reason })
    if (!reason || includeDuplicates) save.push({ ...row, status: 'published' })
  }
  const dryRun = form.fields.dry_run !== 'false'
  return {
    save,
    data: {
      dry_run: dryRun,
      total: rows.length,
      new: rows.length - duplicateRows.length,
      duplicates: duplicateRows.length,
      saved: dryRun ? 0 : save.length,
      duplicate_rows: duplicateRows,
    },
  }
}

export async function mockApi(page: Page, options: IMockApiOptions = {}): Promise<IMockApi> {
  const role = options.role === undefined ? 'admin' : options.role
  const store: Record<string, Row[]> = {
    transactions: structuredClone([
      ...data.transactions,
      ...(options.drafts ? [data.draftTransaction] : []),
    ]),
    categories: structuredClone(data.categories),
    kajian_schedules: structuredClone(data.kajian),
    khotib_schedules: structuredClone(data.khotib),
    khotibs: structuredClone(data.khotibs),
    weekly_verses: structuredClone(data.verses),
    users: structuredClone(data.users),
    ...structuredClone(options.rows ?? {}),
  } as Record<string, Row[]>
  const published = (name: string, row: Row, authorized: boolean) =>
    name !== 'transactions' || authorized || row.status !== 'draft'
  const permissions =
    role === 'admin' ? data.adminPermissions : role === 'staff' ? data.staffPermissions() : {}
  let settings = structuredClone(data.settings)
  let nextId = 1000
  const failures: IMockFailure[] = []
  const api: IMockApi = { requests: [], store, failNext: (failure) => failures.push(failure) }

  await page.route(`${API_ORIGIN}/**`, async (route: Route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const method = request.method()
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const authorized = Boolean(request.headers().authorization)
    const multipart = (request.headers()['content-type'] ?? '').startsWith('multipart/form-data')
    const body = multipart
      ? parseMultipart(
          request.postDataBuffer() ?? Buffer.alloc(0),
          request.headers()['content-type'],
        )
      : request.postData()
        ? request.postDataJSON()
        : undefined
    api.requests.push({ method, path, authorized, body })
    const failureIndex = failures.findIndex(
      (failure) => failure.method === method && failure.path === path,
    )
    const failure = failureIndex >= 0 ? failures.splice(failureIndex, 1)[0] : null
    const error = (status: number) =>
      route.fulfill({
        status,
        headers,
        json: { errors: [{ message: 'Injected', extensions: { code: 'INTERNAL' } }] },
      })
    if (failure && !failure.apply) return error(failure.status)
    const json = (payload: unknown, status = 200) =>
      failure ? error(failure.status) : route.fulfill({ status, headers, json: payload })

    if (path === '/auth/login') {
      if (options.invalidLogin)
        return json(
          { errors: [{ message: 'Invalid', extensions: { code: 'INVALID_CREDENTIALS' } }] },
          401,
        )
      return json({
        data: { access_token: 'access-one', refresh_token: 'refresh-one', expires: 900_000 },
      })
    }
    if (path === '/auth/refresh')
      return json({
        data: { access_token: 'access-two', refresh_token: 'refresh-two', expires: 900_000 },
      })
    if (path === '/auth/logout') {
      return options.logoutFailure
        ? json({ errors: [] }, 503)
        : route.fulfill({ status: 204, headers })
    }
    if (path === '/users/me') {
      const email = store.users.find((user) => user.id === 'admin-user')?.email
      return json({ data: { id: 'admin-user', email, role } })
    }
    if (path === '/permissions/me' || path.startsWith('/permissions/me/'))
      return json({ data: permissions })
    const account = /^\/users(?:\/([^/]+))?$/.exec(path)
    if (account) {
      const refuse = (status: number, code: string) =>
        json({ errors: [{ message: code, extensions: { code } }] }, status)
      if (!authorized) return refuse(401, 'UNAUTHORIZED')
      if (role !== 'admin') return refuse(403, 'FORBIDDEN')
      const id = account[1]
      const change = { ...(body as Row | undefined) }
      delete change.password // never stored or returned
      if (store.users.some((user) => user.email === change.email && user.id !== id))
        return refuse(409, 'ALREADY_EXISTS')
      if (!id) {
        if (method === 'POST') {
          const created = { id: `user-${++nextId}`, name: null, is_active: true, ...change }
          store.users.push(created)
          return json({ data: created })
        }
        return json({ data: applyQuery(store.users, url).data })
      }
      const index = store.users.findIndex((user) => user.id === id)
      if (index < 0) return refuse(404, 'NOT_FOUND')
      if (method === 'DELETE') {
        store.users.splice(index, 1)
        return failure ? error(failure.status) : route.fulfill({ status: 204, headers })
      }
      if (method === 'PATCH') store.users[index] = { ...store.users[index], ...change }
      return json({ data: store.users[index] })
    }
    if (path === '/items/app_settings') {
      if (method === 'PATCH') settings = { ...settings, ...(body as Row) }
      return json({ data: settings })
    }
    if (path === '/items/transactions/import' && method === 'POST') {
      const form = body as IMultipartBody
      const outcome = await mockImport(form, store.transactions, store.categories)
      if ('errors' in outcome) return json({ errors: outcome.errors }, outcome.status)
      if (form.fields.dry_run === 'false') {
        for (const row of outcome.save) store.transactions.push({ id: ++nextId, ...row })
      }
      return json({ data: outcome.data })
    }
    const item = /^\/items\/(\w+)(?:\/([^/]+))?$/.exec(path)
    if (item && store[item[1]]) {
      const [, name, id] = item
      const rows = store[name]
      const khotibName = name === 'khotibs' ? (body as Row | undefined)?.name : undefined
      if (
        khotibName !== undefined &&
        rows.some(
          (row) =>
            String(row.id) !== id &&
            String(row.name).toLowerCase() === String(khotibName).toLowerCase(),
        )
      )
        return json(
          {
            errors: [{ message: 'Value must be unique', extensions: { code: 'ALREADY_EXISTS' } }],
          },
          409,
        )
      if (!id && method === 'GET') {
        const visible = rows.filter((row) => published(name, row, authorized))
        const { data: page, filterCount } = applyQuery(visible, url)
        return json({ data: page, meta: { filter_count: filterCount } })
      }
      if (!id && method === 'POST') {
        const created = { id: ++nextId, ...(body as Row) }
        rows.push(created)
        return json({ data: created })
      }
      const index = rows.findIndex(
        (row) => String(row.id) === id && published(name, row, authorized),
      )
      if (index < 0)
        return json({ errors: [{ message: 'Not found', extensions: { code: 'NOT_FOUND' } }] }, 404)
      if (method === 'PATCH') {
        // The Go API moves the schedules to the new name.
        if (khotibName !== undefined)
          for (const schedule of store.khotib_schedules)
            if (schedule.khotib_name === rows[index].name) schedule.khotib_name = khotibName
        rows[index] = { ...rows[index], ...(body as Row) }
        return json({ data: rows[index] })
      }
      if (method === 'DELETE') {
        rows.splice(index, 1)
        return failure ? error(failure.status) : route.fulfill({ status: 204, headers })
      }
      return json({ data: rows[index] })
    }
    return json(
      { errors: [{ message: `Unmocked ${method} ${path}`, extensions: { code: 'NOT_FOUND' } }] },
      404,
    )
  })
  return api
}
