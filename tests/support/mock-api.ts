// In-memory stand-in for the Go backend (Directus-shaped envelopes), served through
// page.route so both the Astro and the React build talk to identical data.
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
    weekly_verses: structuredClone(data.verses),
    ...structuredClone(options.rows ?? {}),
  } as Record<string, Row[]>
  const published = (name: string, row: Row, authorized: boolean) =>
    name !== 'transactions' || authorized || row.status !== 'draft'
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
    const body = request.postData() ? request.postDataJSON() : undefined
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
    if (path === '/users/me')
      return json({ data: { id: 'admin-user', email: 'admin@example.test', role } })
    if (path === '/permissions/me')
      return json({ data: role === 'admin' ? data.adminPermissions : {} })
    if (path.startsWith('/permissions/me/'))
      return json({ data: role === 'admin' ? data.adminPermissions : {} })
    if (path === '/items/app_settings') {
      if (method === 'PATCH') settings = { ...settings, ...(body as Row) }
      return json({ data: settings })
    }
    const item = /^\/items\/(\w+)(?:\/([^/]+))?$/.exec(path)
    if (item && store[item[1]]) {
      const [, name, id] = item
      const rows = store[name]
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
