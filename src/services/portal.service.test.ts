import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const tokens = { access_token: 'access', refresh_token: 'refresh', expires: 60_000 }
const user = { id: 'editor', email: 'editor@example.test', role: null }
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

async function setup(handler: (url: URL, init: RequestInit) => Response | Promise<Response>) {
  vi.resetModules()
  vi.stubEnv('VITE_API_URL', 'https://api.example.test')
  const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) =>
    handler(new URL(String(url)), init ?? {}),
  )
  vi.stubGlobal('fetch', fetchMock)
  const auth = await import('@/services/auth.service')
  const items = await import('@/services/items.service')
  const settings = await import('@/services/settings.service')
  const portal = await import('@/services/portal.service')
  const api = {
    ...items,
    ...settings,
    loadState: async () => (await portal.loadPortalState()).state,
  }
  return { auth, api, fetchMock }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('Portal API CRUD', () => {
  it('uses the collection and item endpoints, preserves page metadata, and accepts 204 deletes', async () => {
    const calls: { path: string; method: string; body?: string }[] = []
    const { auth, api } = await setup((url, init) => {
      calls.push({
        path: `${url.pathname}${url.search}`,
        method: init.method ?? 'GET',
        body: String(init.body ?? ''),
      })
      if (url.pathname === '/auth/login') return json(tokens)
      if (url.pathname === '/users/me') return json(user)
      if (url.pathname === '/items/transactions' && init.method === 'POST') {
        return json({ id: 8, ...JSON.parse(String(init.body)) })
      }
      if (url.pathname === '/items/transactions/8' && init.method === 'PATCH') {
        return json({ id: 8, ...JSON.parse(String(init.body)) })
      }
      if (url.pathname === '/items/transactions/8' && init.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      if (url.pathname === '/items/transactions' && (init.method ?? 'GET') === 'GET') {
        return new Response(JSON.stringify({ data: [{ id: 8 }], meta: { filter_count: 7 } }), {
          headers: { 'Content-Type': 'application/json' },
        })
      }
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    await auth.login('editor@example.test', 'password')

    await expect(
      api.createItem('transactions', {
        date: '2026-01-02',
        type: 'in',
        via: 'CASH',
        category: 'Infaq',
        amount: '9007199254740993',
        description: 'Donasi',
      }),
    ).resolves.toMatchObject({ amount: '9007199254740993' })
    await expect(
      api.updateItem('transactions', 8, { amount: '9007199254740995' }),
    ).resolves.toMatchObject({ amount: '9007199254740995' })
    await expect(api.deleteItem('transactions', 8)).resolves.toBeUndefined()
    await expect(
      api.listItemsPage('transactions', {
        page: 2,
        limit: 25,
        sort: '-date',
        filter: { status: { _eq: 'published' } },
      }),
    ).resolves.toEqual({ data: [{ id: 8 }], filterCount: 7 })

    expect(
      calls.find((call) => call.path === '/items/transactions' && call.method === 'POST')?.body,
    ).toContain('"amount":"9007199254740993"')
    expect(
      calls.some((call) => call.path.includes('page=2') && call.path.includes('meta=filter_count')),
    ).toBe(true)
    expect(
      calls.some((call) => call.path === '/items/transactions/8' && call.method === 'DELETE'),
    ).toBe(true)
  })

  it('uses the settings singleton endpoint and rejects fields outside the allowlist', async () => {
    const { auth, api, fetchMock } = await setup((url, init) => {
      if (url.pathname === '/auth/login') return json(tokens)
      if (url.pathname === '/users/me') return json(user)
      if (url.pathname === '/items/app_settings' && (init.method ?? 'GET') === 'GET') {
        return json({ mosque_name: 'Al-Hakam', hijri_offset: 1 })
      }
      if (url.pathname === '/items/app_settings' && init.method === 'PATCH') {
        return json({ mosque_name: 'Masjid', hijri_offset: 1 })
      }
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    await auth.login('editor@example.test', 'password')
    await expect(api.readSettings()).resolves.toMatchObject({
      mosque_name: 'Al-Hakam',
      hijri_offset: 1,
    })
    await api.updateSettings({ mosque_name: 'Masjid' })
    const settingsRequests = fetchMock.mock.calls.filter(
      ([url]) => new URL(String(url)).pathname === '/items/app_settings',
    )
    expect(settingsRequests).toHaveLength(2)
    expect(new Headers(settingsRequests[0][1]?.headers).has('Authorization')).toBe(false)
    expect(new Headers(settingsRequests[1][1]?.headers).get('Authorization')).toMatch(/^Bearer /)
    const count = fetchMock.mock.calls.length
    await expect(api.updateSettings({ unknown_field: 'value' })).rejects.toThrow(
      'tidak dapat disimpan',
    )
    expect(fetchMock).toHaveBeenCalledTimes(count)
  })

  it('continues through all list pages until the final short page', async () => {
    const pages: number[] = []
    const { api } = await setup((url) => {
      if (url.pathname !== '/items/categories')
        throw new Error(`Unexpected request: ${url.pathname}`)
      const page = Number(url.searchParams.get('page'))
      pages.push(page)
      return json(page === 1 ? [{ id: 1 }, { id: 2 }] : [{ id: 3 }])
    })
    await expect(api.listAllItems('categories', { limit: 2 })).resolves.toEqual([
      { id: 1 },
      { id: 2 },
      { id: 3 },
    ])
    expect(pages).toEqual([1, 2])
  })
})

describe('Kajian agenda normalization', () => {
  const settings = {
    mosque_name: 'Al-Hakam',
    mosque_subtitle: null,
    address: null,
    youtube_url: null,
    hijri_offset: 0,
    last_updated: null,
    prayer_lat: null,
    prayer_lng: null,
  }
  const categories = [{ id: 1, name: 'Infaq', type: 'in', is_excluded: false, sort: 1 }]
  const listResponse = (data: unknown[]) =>
    new Response(JSON.stringify({ data, meta: { filter_count: data.length } }), {
      headers: { 'Content-Type': 'application/json' },
    })

  async function loadWith(kajian: unknown[], requests: URL[] = []) {
    const { api } = await setup((url) => {
      requests.push(url)
      if (url.pathname === '/items/app_settings') return json(settings)
      if (url.pathname === '/items/categories') return listResponse(categories)
      if (url.pathname === '/items/kajian_schedules') return listResponse(kajian)
      if (url.pathname.startsWith('/items/')) return listResponse([])
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    return api
  }

  it('sorts dated schedules by date, then sort, then id and keeps Jakarta dates verbatim', async () => {
    const requests: URL[] = []
    const api = await loadWith(
      [
        {
          id: 1,
          date: '2026-12-07',
          time_label: 'Ba’da Zuhur',
          speaker: 'Ust. A',
          topic: 'Tema A',
          sort: 2,
        },
        {
          id: 2,
          date: '2026-12-07',
          time_label: 'Pagi',
          speaker: 'Ust. B',
          topic: 'Tema B',
          sort: 1,
        },
        { id: 3, date: '2026-12-08', time_label: null, speaker: null, topic: null, sort: null },
      ],
      requests,
    )
    const state = await api.loadState()
    expect(state.kajian.map((item) => [item.id, item.date])).toEqual([
      [2, '2026-12-07'],
      [1, '2026-12-07'],
      [3, '2026-12-08'],
    ])
    expect(state.kajian[2]).toMatchObject({ time: '', speaker: '', theme: '', sort: null })
    expect(
      requests.some(
        (url) =>
          url.pathname === '/items/kajian_schedules' &&
          url.searchParams.get('sort') === 'date,sort,id',
      ),
    ).toBe(true)
  })

  it('keeps undated rows for managers instead of blanking the whole portal', async () => {
    const api = await loadWith([
      {
        id: 1,
        date: '2026-12-08',
        time_label: 'Ba’da Zuhur',
        speaker: 'Ust. A',
        topic: 'Tema A',
        sort: 1,
      },
      {
        id: 2,
        day_name: 'Senin',
        time_label: 'Ba’da Zuhur',
        speaker: 'Ust. Lama',
        topic: 'Tema Lama',
      },
      { id: 3, date: '2026-02-30', time_label: 'Pagi', speaker: 'Ust. B', topic: 'Tema B' },
      { id: 4, date: null },
      { id: 5, date: '2026-12-07', speaker: 'Ust. C' },
      { id: 6, date: '2026-12-10', sort: 1.5 },
      { date: '2026-12-11', speaker: 'Tanpa ID' },
    ])
    const state = await api.loadState()
    // Dated rows stay ordered by date; unreadable rows (bad id or sort) are skipped; rows without a
    // readable date are kept with `date: null` and sorted last.
    expect(state.kajian.map((item) => [item.id, item.date])).toEqual([
      [5, '2026-12-07'],
      [1, '2026-12-08'],
      [2, null],
      [3, null],
      [4, null],
    ])
    expect(state.kajian[2]).toMatchObject({
      time: 'Ba’da Zuhur',
      speaker: 'Ust. Lama',
      theme: 'Tema Lama',
    })
    // The rest of the portal still loads even though a schedule row is incomplete.
    expect(state.settings?.mosque_name).toBe('Al-Hakam')
    expect(state.categories).toHaveLength(1)
  })

  it('writes date and rejects the retired day_name field', async () => {
    const { auth, api } = await setup((url, init) => {
      if (url.pathname === '/auth/login') return json(tokens)
      if (url.pathname === '/users/me') return json(user)
      if (url.pathname === '/items/kajian_schedules' && init.method === 'POST')
        return json({ id: 4 })
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    await auth.login('editor@example.test', 'password')
    await expect(
      api.createItem('kajian_schedules', {
        date: '2026-12-09',
        time_label: 'Ba’da Zuhur',
        speaker: 'Ust. C',
        topic: 'Tema C',
        sort: 1,
      }),
    ).resolves.toEqual({ id: 4 })
    await expect(api.createItem('kajian_schedules', { day_name: 'Senin' })).rejects.toThrow(
      'Kolom day_name tidak dapat disimpan.',
    )
  })
})
