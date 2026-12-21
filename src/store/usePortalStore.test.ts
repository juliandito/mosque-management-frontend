import { afterEach, describe, expect, it, vi } from 'vitest'

const tokens = { access_token: 'access', refresh_token: 'refresh', expires: 60_000 }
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
const published = {
  id: 1,
  date: '2026-11-01',
  type: 'in',
  via: 'BRI',
  amount: '1000',
  category: 'Infaq',
  description: '',
  status: 'published',
}
const draft = {
  id: 2,
  date: '2026-11-02',
  type: 'in',
  via: 'BRI',
  amount: '5000',
  category: 'Infaq',
  description: '',
  status: 'draft',
}
const json = (data: unknown) =>
  new Response(
    JSON.stringify({ data, meta: { filter_count: Array.isArray(data) ? data.length : 0 } }),
    {
      headers: { 'Content-Type': 'application/json' },
    },
  )

async function setup(role = 'admin') {
  vi.resetModules()
  vi.stubEnv('VITE_API_URL', 'https://api.example.test')
  sessionStorage.clear()
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(url)).pathname
    const authed = new Headers(init?.headers).has('Authorization')
    if (path === '/auth/login') return json(tokens)
    if (path === '/auth/logout') return new Response(null, { status: 204 })
    if (path === '/users/me') return json({ id: 'u', email: 'a@example.test', role })
    if (path === '/items/app_settings') return json(settings)
    if (path === '/items/transactions') {
      if (authed) return json([draft, published])
      return json([published])
    }
    if (path.startsWith('/items/')) return json([])
    throw new Error(`Unexpected request: ${path}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  const auth = await import('@/services/auth.service')
  const portal = await import('@/store/usePortalStore')
  const authStore = await import('@/store/useAuthStore')
  return { auth, portal, authStore, fetchMock }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('portal store drafts (doc §1.2.8)', () => {
  it('anonymous reads exclude drafts and the selector keeps totals published-only', async () => {
    const { portal } = await setup()
    await portal.usePortalStore.getState().refresh()
    const store = portal.usePortalStore.getState()
    expect(store.state.transactions.map((item) => item.id)).toEqual([1])
    expect(store.dataSource).toBe('api')
    expect(document.documentElement.dataset.dataSource).toBe('api')
    expect(
      portal
        .selectPublishedTransactions({
          state: {
            ...store.state,
            transactions: [
              { ...store.state.transactions[0], status: 'draft' },
              ...store.state.transactions,
            ],
          },
        })
        .map((item) => item.id),
    ).toEqual([1])
  })

  it('admin sees drafts after sign-in and loses them at once on sign-out', async () => {
    const { auth, portal, authStore } = await setup()
    const stop = portal.startPortalSessionSync()
    await portal.usePortalStore.getState().refresh()
    await auth.login('a@example.test', 'password')
    expect(authStore.useAuthStore.getState().isAdmin).toBe(true)
    await vi.waitFor(() =>
      expect(portal.usePortalStore.getState().state.transactions.map((item) => item.id)).toEqual([
        2, 1,
      ]),
    )
    expect(
      portal.selectPublishedTransactions(portal.usePortalStore.getState()).map((item) => item.id),
    ).toEqual([1])

    const logout = auth.logout()
    // Drafts are stripped synchronously on the auth change, before the anonymous refetch lands.
    expect(
      portal.usePortalStore.getState().state.transactions.some((item) => item.status === 'draft'),
    ).toBe(false)
    await logout
    await vi.waitFor(() => expect(portal.usePortalStore.getState().status).toBe('ready'))
    expect(portal.usePortalStore.getState().state.transactions.map((item) => item.id)).toEqual([1])
    stop()
  })

  it('staff see drafts too, and lose them at once on sign-out', async () => {
    const { auth, portal, authStore } = await setup('staff')
    const stop = portal.startPortalSessionSync()
    await portal.usePortalStore.getState().refresh()
    await auth.login('a@example.test', 'password')
    expect(authStore.useAuthStore.getState()).toMatchObject({ isAdmin: false, canReadDrafts: true })
    await vi.waitFor(() =>
      expect(portal.usePortalStore.getState().state.transactions.map((item) => item.id)).toEqual([
        2, 1,
      ]),
    )
    expect(
      portal.selectPublishedTransactions(portal.usePortalStore.getState()).map((item) => item.id),
    ).toEqual([1])

    const logout = auth.logout()
    expect(
      portal.usePortalStore.getState().state.transactions.some((item) => item.status === 'draft'),
    ).toBe(false)
    await logout
    stop()
  })

  it('a session with an unknown role never sends the token for portal reads', async () => {
    const { auth, portal, authStore, fetchMock } = await setup('viewer')
    portal.startPortalSessionSync()
    await auth.login('a@example.test', 'password')
    expect(authStore.useAuthStore.getState()).toMatchObject({
      isAdmin: false,
      canReadDrafts: false,
    })
    await portal.usePortalStore.getState().refresh()
    const authedItemReads = fetchMock.mock.calls.filter(
      ([url, init]) =>
        new URL(String(url)).pathname.startsWith('/items/') &&
        new Headers(init?.headers).has('Authorization'),
    )
    expect(authedItemReads).toHaveLength(0)
  })

  it('uses the labelled demo data when no API URL is configured', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_API_URL', '')
    const { usePortalStore } = await import('@/store/usePortalStore')
    await usePortalStore.getState().refresh()
    const store = usePortalStore.getState()
    expect(store.dataSource).toBe('fallback')
    expect(store.state.transactions.length).toBeGreaterThan(0)
    expect(typeof store.state.transactions[0].amount).toBe('string')
    expect(store.state.verses.map((verse) => verse.weekOrder)).toEqual(
      store.state.verses.map((_, index) => index),
    )
  })
})
