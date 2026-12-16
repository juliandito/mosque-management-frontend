import { afterEach, describe, expect, it, vi } from 'vitest'

const tokens = { access_token: 'access', refresh_token: 'refresh', expires: 60_000 }
const user = { id: 'editor', email: 'editor@example.test', role: null }
const json = (data: unknown) =>
  new Response(JSON.stringify({ data }), { headers: { 'Content-Type': 'application/json' } })

async function setup(permissions: unknown, itemPermissions: unknown = permissions) {
  vi.resetModules()
  vi.stubEnv('VITE_API_URL', 'https://api.example.test')
  const fetchMock = vi.fn((url: string | URL | Request) => {
    const path = new URL(String(url)).pathname
    if (path === '/auth/login') return Promise.resolve(json(tokens))
    if (path === '/users/me') return Promise.resolve(json(user))
    if (path === '/permissions/me') return Promise.resolve(json(permissions))
    if (path.startsWith('/permissions/me/')) return Promise.resolve(json(itemPermissions))
    throw new Error(`Unexpected request: ${path}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  const auth = await import('@/services/auth.service')
  const manager = await import('@/services/permissions.service')
  await auth.login('editor@example.test', 'password')
  return { auth, manager, fetchMock }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('management permissions', () => {
  it('does not treat a signed-in read-only account as a manager', async () => {
    const { manager } = await setup({
      transactions: { read: { access: 'full', fields: ['*'] } },
    })
    await expect(manager.hasManagementAccess()).resolves.toBe(false)
    await expect(manager.requirePermission('transactions', 'create')).rejects.toThrow(
      'tidak memiliki izin',
    )
  })

  it('enforces field-level collection permissions', async () => {
    const { manager } = await setup({
      transactions: { create: { access: 'full', fields: ['date', 'amount'] } },
    })
    await expect(
      manager.requirePermission('transactions', 'create', { fields: ['date', 'amount'] }),
    ).resolves.toBeUndefined()
    await expect(
      manager.requirePermission('transactions', 'create', { fields: ['description'] }),
    ).rejects.toThrow('kolom tidak diizinkan')
  })

  it('checks item-level rules for partial collection access', async () => {
    const { manager, fetchMock } = await setup(
      { transactions: { update: { access: 'partial', fields: ['amount'] } } },
      { transactions: { update: { access: 'none', fields: [] } } },
    )
    await expect(
      manager.requirePermission('transactions', 'update', {
        itemId: 42,
        fields: ['amount'],
      }),
    ).rejects.toThrow('tidak memiliki izin')
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).endsWith('/permissions/me/transactions/42')),
    ).toBe(true)
  })

  it('rejects unknown collections even when a session has broad permissions', async () => {
    const { manager } = await setup({
      transactions: { create: { access: 'full', fields: ['*'] } },
      users: { update: { access: 'full', fields: ['*'] } },
    })
    await expect(manager.requirePermission('users', 'update')).rejects.toThrow(
      'Koleksi pengelolaan tidak diizinkan',
    )
  })
})
