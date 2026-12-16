import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>

const initial = { access_token: 'access-one', refresh_token: 'refresh-one', expires: 60_000 }
const rotated = { access_token: 'access-two', refresh_token: 'refresh-two', expires: 60_000 }
const user = { id: 'test-user', email: 'person@example.test', role: 'test-role' }
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
const failure = (status: number, code: string) =>
  new Response(JSON.stringify({ errors: [{ extensions: { code } }] }), { status })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept
    reject = fail
  })
  return { promise, resolve, reject }
}

function mockFetch(handler: (path: string, init: RequestInit) => Response | Promise<Response>) {
  return vi.fn((url: string | URL | Request, init?: RequestInit) =>
    handler(new URL(String(url)).pathname, init ?? {}),
  )
}

const storageKey = 'alhakam.session.v1'

function createStorage(): Storage {
  const entries = new Map<string, string>()
  return {
    get length() {
      return entries.size
    },
    clear: () => {
      entries.clear()
    },
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => [...entries.keys()][index] ?? null,
    removeItem: (key) => {
      entries.delete(key)
    },
    setItem: (key, value) => {
      entries.set(key, String(value))
    },
  }
}

function seedSession(storage: Storage, value: Row): void {
  storage.setItem(storageKey, JSON.stringify(value))
}

function storedSession(storage: Storage): Row {
  return JSON.parse(String(storage.getItem(storageKey))) as Row
}

async function setup(
  handler: (path: string, init: RequestInit) => Response | Promise<Response>,
  options: { storage?: Storage } = {},
) {
  vi.resetModules()
  vi.stubEnv('VITE_API_URL', 'https://api.example.test')
  const fetchMock = mockFetch(handler)
  const storage = options.storage ?? createStorage()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('sessionStorage', storage)
  const auth = await import('@/services/auth.service')
  return { auth, fetchMock, storage }
}

function bearer(init: RequestInit) {
  return new Headers(init.headers).get('Authorization')
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('Sign-in session', () => {
  it('sends JSON login and loads the current user with the access token', async () => {
    const loading = deferred<Response>()
    const { auth, fetchMock } = await setup((path, init) => {
      if (path === '/auth/login') {
        expect(JSON.parse(String(init.body))).toEqual({
          email: 'person@example.test',
          password: 'test-password',
          mode: 'json',
        })
        return json(initial)
      }
      expect(path).toBe('/users/me')
      expect(bearer(init)).toBe('Bearer access-one')
      return loading.promise
    })
    const login = auth.login(' person@example.test ', 'test-password')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(auth.getAuthState()).toMatchObject({ status: 'signing-in', user: null })
    loading.resolve(json(user))
    await login
    expect(auth.getAuthState()).toMatchObject({ status: 'signed-in', user })
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('omit')
  })

  it('reports invalid credentials and does not create a session', async () => {
    const { auth } = await setup(() => failure(403, 'INVALID_CREDENTIALS'))
    await expect(auth.login('person@example.test', 'wrong')).rejects.toThrow(
      'Email atau kata sandi tidak valid',
    )
    expect(auth.getAuthState().status).toBe('signed-out')
  })

  it('reports network and current-user authorization failures without exposing a session', async () => {
    const network = await setup(() => Promise.reject(new Error('secret transport detail')))
    await expect(network.auth.login('person@example.test', 'password')).rejects.toThrow(
      'Tidak dapat terhubung',
    )
    const denied = await setup((path) =>
      path === '/auth/login' ? json(initial) : failure(403, 'FORBIDDEN'),
    )
    await expect(denied.auth.login('person@example.test', 'password')).rejects.toThrow(
      'Akses ditolak',
    )
    expect(denied.auth.getAuthState().status).toBe('signed-out')
  })

  it.each([
    { ...initial, refresh_token: '' },
    { ...initial, expires: 0 },
    { ...initial, expires: '60000' },
  ])('rejects invalid token pair %#', async (pair) => {
    const { auth } = await setup(() => json(pair))
    await expect(auth.login('person@example.test', 'password')).rejects.toThrow(
      'Respons sesi tidak valid',
    )
    expect(auth.isSignedIn()).toBe(false)
  })

  it('rotates both tokens and uses the new refresh token for logout', async () => {
    const { auth } = await setup((path, init) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') {
        expect(JSON.parse(String(init.body))).toEqual({
          refresh_token: 'refresh-one',
          mode: 'json',
        })
        return json(rotated)
      }
      if (path === '/auth/logout') {
        expect(JSON.parse(String(init.body))).toEqual({
          refresh_token: 'refresh-two',
          mode: 'json',
        })
        return new Response(null, { status: 204 })
      }
      expect(bearer(init)).toBe('Bearer access-two')
      return json({ ok: true })
    })
    await auth.login('person@example.test', 'password')
    vi.advanceTimersByTime(56_000)
    await auth.apiRequest('/items/example', {}, true)
    await auth.logout()
    expect(auth.isSignedIn()).toBe(false)
  })

  it('deduplicates concurrent refresh requests', async () => {
    const refresh = deferred<Response>()
    const { auth, fetchMock } = await setup((path, init) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') return refresh.promise
      expect(bearer(init)).toBe('Bearer access-two')
      return json({ ok: true })
    })
    await auth.login('person@example.test', 'password')
    vi.advanceTimersByTime(56_000)
    const requests = [auth.apiRequest('/first', {}, true), auth.apiRequest('/second', {}, true)]
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh')),
    ).toHaveLength(1)
    refresh.resolve(json(rotated))
    await Promise.all(requests)
  })

  it('deduplicates concurrent expired-token responses from reads', async () => {
    const pending = deferred<Response>()
    const { auth, fetchMock } = await setup((path, init) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') return pending.promise
      return bearer(init) === 'Bearer access-one'
        ? failure(401, 'TOKEN_EXPIRED')
        : json({ ok: true })
    })
    await auth.login('person@example.test', 'password')
    const reads = [auth.apiRequest('/first', {}, true), auth.apiRequest('/second', {}, true)]
    await vi.waitFor(() => {
      expect(
        fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh')),
      ).toHaveLength(1)
    })
    pending.resolve(json(rotated))
    await expect(Promise.all(reads)).resolves.toEqual([{ ok: true }, { ok: true }])
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh')),
    ).toHaveLength(1)
  })

  it('clears the session and requests sign-in when refresh fails', async () => {
    const { auth } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      return failure(401, 'INVALID_TOKEN')
    })
    await auth.login('person@example.test', 'password')
    vi.advanceTimersByTime(61_000)
    await expect(auth.apiRequest('/items/example', {}, true)).rejects.toThrow()
    expect(auth.getAuthState()).toMatchObject({
      status: 'signed-out',
      notice: expect.stringContaining('Silakan masuk'),
    })
  })

  it('does not refresh ordinary denials or replay an expired-token mutation', async () => {
    const { auth, fetchMock } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/forbidden') return failure(403, 'FORBIDDEN')
      return failure(401, 'TOKEN_EXPIRED')
    })
    await auth.login('person@example.test', 'password')
    await expect(auth.apiRequest('/forbidden', {}, true)).rejects.toThrow('Akses ditolak')
    expect(auth.isSignedIn()).toBe(true)
    await expect(
      auth.apiRequest('/mutation', { method: 'POST', body: '{}' }, true),
    ).rejects.toThrow()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/mutation'))).toHaveLength(
      1,
    )
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh')),
    ).toHaveLength(0)
    expect(auth.isSignedIn()).toBe(false)
  })

  it('retries a safe read once after an expired token response', async () => {
    let reads = 0
    const { auth } = await setup((path, init) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') return json(rotated)
      if (++reads === 1) return failure(403, 'TOKEN_EXPIRED')
      expect(bearer(init)).toBe('Bearer access-two')
      return json({ ok: true })
    })
    await auth.login('person@example.test', 'password')
    await expect(auth.apiRequest('/read', {}, true)).resolves.toEqual({ ok: true })
    expect(reads).toBe(2)
  })

  it('clears local state and reports server logout failure', async () => {
    const { auth } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      return failure(503, 'SERVICE_UNAVAILABLE')
    })
    await auth.login('person@example.test', 'password')
    await expect(auth.logout()).rejects.toThrow('logout pada server tidak dapat dipastikan')
    expect(auth.isSignedIn()).toBe(false)
  })

  it('keeps public requests anonymous after login', async () => {
    const { auth } = await setup((path, init) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      expect(bearer(init)).toBeNull()
      return json([])
    })
    await auth.login('person@example.test', 'password')
    await expect(auth.apiRequest('/items/public')).resolves.toEqual([])
  })

  it('revokes the rotated token when logout overlaps refresh and rejects the stale request', async () => {
    const pending = deferred<Response>()
    const { auth } = await setup((path, init) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') return pending.promise
      if (path === '/auth/logout') {
        expect(JSON.parse(String(init.body)).refresh_token).toBe('refresh-two')
        return new Response(null, { status: 204 })
      }
      throw new Error('stale request must not be sent')
    })
    await auth.login('person@example.test', 'password')
    vi.advanceTimersByTime(56_000)
    const request = auth.apiRequest('/read', {}, true)
    const rejected = expect(request).rejects.toThrow('Sesi telah berakhir')
    const logout = auth.logout()
    expect(auth.isSignedIn()).toBe(false)
    pending.resolve(json(rotated))
    await Promise.all([rejected, logout])
    expect(auth.isSignedIn()).toBe(false)
  })

  it('reports uncertainty if a refresh fails while logout is waiting', async () => {
    const pending = deferred<Response>()
    const { auth } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') return pending.promise
      if (path === '/auth/logout') return new Response(null, { status: 204 })
      throw new Error('unexpected request')
    })
    await auth.login('person@example.test', 'password')
    vi.advanceTimersByTime(56_000)
    const read = auth.apiRequest('/read', {}, true)
    const readFailure = expect(read).rejects.toThrow()
    const logoutFailure = expect(auth.logout()).rejects.toThrow(
      'logout pada server tidak dapat dipastikan',
    )
    pending.reject(new Error('network error'))
    await Promise.all([readFailure, logoutFailure])
    expect(auth.isSignedIn()).toBe(false)
  })

  it('discards an authorized response that arrives after logout', async () => {
    const pending = deferred<Response>()
    const { auth } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/logout') return new Response(null, { status: 204 })
      return pending.promise
    })
    await auth.login('person@example.test', 'password')
    const read = auth.apiRequest('/read', {}, true)
    const rejected = expect(read).rejects.toThrow('Sesi telah berakhir')
    await auth.logout()
    pending.resolve(json({ value: 'stale' }))
    await rejected
  })

  it('clears the session if a refreshed access token is also rejected', async () => {
    const { auth } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/refresh') return json(rotated)
      return failure(401, 'TOKEN_EXPIRED')
    })
    await auth.login('person@example.test', 'password')
    await expect(auth.apiRequest('/read', {}, true)).rejects.toThrow()
    expect(auth.getAuthState()).toMatchObject({
      status: 'signed-out',
      notice: expect.stringContaining('Silakan masuk'),
    })
  })

  it('persists the session in tab storage and removes it on logout', async () => {
    const { auth, storage } = await setup((path) => {
      if (path === '/auth/login') return json(initial)
      if (path === '/users/me') return json(user)
      if (path === '/auth/logout') return new Response(null, { status: 204 })
      throw new Error('unexpected request')
    })
    await auth.login('person@example.test', 'password')
    expect(storedSession(storage)).toMatchObject({
      accessToken: 'access-one',
      refreshToken: 'refresh-one',
      user,
    })
    await auth.logout()
    expect(storage.getItem(storageKey)).toBeNull()
  })

  it('restores a stored session after a reload and revalidates the user', async () => {
    const storage = createStorage()
    seedSession(storage, {
      accessToken: 'access-one',
      refreshToken: 'refresh-one',
      expiresAt: Date.now() + 60_000,
      user,
    })
    const { auth } = await setup(
      (path, init) => {
        expect(path).toBe('/users/me')
        expect(bearer(init)).toBe('Bearer access-one')
        return json(user)
      },
      { storage },
    )
    await auth.restoreSession()
    expect(auth.getAuthState()).toMatchObject({ status: 'signed-in', user })
    expect(auth.isSignedIn()).toBe(true)
    expect(storedSession(storage)).toMatchObject({ accessToken: 'access-one', user })
  })

  it('refreshes an expired stored session before restoring the user', async () => {
    const storage = createStorage()
    seedSession(storage, {
      accessToken: 'access-one',
      refreshToken: 'refresh-one',
      expiresAt: Date.now() - 1_000,
      user,
    })
    const { auth } = await setup(
      (path, init) => {
        if (path === '/auth/refresh') {
          expect(JSON.parse(String(init.body))).toEqual({
            refresh_token: 'refresh-one',
            mode: 'json',
          })
          return json(rotated)
        }
        expect(path).toBe('/users/me')
        expect(bearer(init)).toBe('Bearer access-two')
        return json(user)
      },
      { storage },
    )
    await auth.restoreSession()
    expect(auth.getAuthState()).toMatchObject({ status: 'signed-in', user })
    expect(storedSession(storage)).toMatchObject({
      accessToken: 'access-two',
      refreshToken: 'refresh-two',
    })
  })

  it('discards a stored session that cannot be revalidated', async () => {
    const storage = createStorage()
    seedSession(storage, {
      accessToken: 'access-one',
      refreshToken: 'refresh-one',
      expiresAt: Date.now() + 60_000,
      user,
    })
    const { auth } = await setup(() => failure(403, 'FORBIDDEN'), { storage })
    await auth.restoreSession()
    expect(auth.getAuthState()).toMatchObject({
      status: 'signed-out',
      notice: expect.stringContaining('Silakan masuk'),
    })
    expect(auth.isSignedIn()).toBe(false)
    expect(storage.getItem(storageKey)).toBeNull()
  })

  it('ignores a malformed stored session without contacting the server', async () => {
    const storage = createStorage()
    storage.setItem(storageKey, '{not json')
    const { auth, fetchMock } = await setup(
      () => {
        throw new Error('unexpected request')
      },
      { storage },
    )
    await auth.restoreSession()
    expect(auth.getAuthState().status).toBe('signed-out')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(storage.getItem(storageKey)).toBeNull()
  })

  it('keeps the in-memory session when tab storage rejects writes', async () => {
    const storage = createStorage()
    storage.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    const { auth } = await setup(
      (path) => {
        if (path === '/auth/login') return json(initial)
        if (path === '/users/me') return json(user)
        throw new Error('unexpected request')
      },
      { storage },
    )
    await auth.login('person@example.test', 'password')
    expect(auth.isSignedIn()).toBe(true)
    expect(auth.getAuthState()).toMatchObject({ status: 'signed-in', user })
  })
})
