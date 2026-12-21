// Sign-in session: JSON-mode tokens in memory, mirrored to this tab's sessionStorage (never
// localStorage). Port of mosque-management-client/src/lib/auth.ts; the semantics are pinned
// by session.test.ts:
//
// - proactive refresh when the access token expires within 5 s;
// - one refresh in flight per session generation (single-flight);
// - after 401 / 403 TOKEN_EXPIRED|INVALID_TOKEN, only GET/HEAD are retried once; a write is
//   never replayed and clears the session instead;
// - every sign-in/out bumps `generation`, so late responses from an old session are discarded.
//
// UI code must not import this module; use services/auth.service.ts.
import { ApiConstants } from '@/constants/ApiConstants'
import type {
  IAuthState,
  ICurrentUser,
  IEffectivePermission,
  ITokens,
  TEffectivePermissions,
  TPermissionAction,
} from '@/interfaces/auth.interfaces'
import { ApiError } from './api-error'
import { record, request } from './api'

type StoredSession = ITokens & { user: ICurrentUser | null }

const storageKey = 'alhakam.session.v1'
const sessionEnded = 'Sesi telah berakhir. Silakan masuk kembali.'

let tokens: ITokens | null = null
let state: IAuthState = { status: 'signed-out', user: null, notice: '' }
let generation = 0
let refreshInFlight: { generation: number; promise: Promise<ITokens> } | null = null
const listeners = new Set<() => void>()

// ---------------------------------------------------------------------------
// State and subscription
// ---------------------------------------------------------------------------

/** Subscribes to auth changes (sign-in, sign-out, user change). Returns an unsubscribe. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notify(next: IAuthState): void {
  state = next
  listeners.forEach((listener) => listener())
}

export function getAuthState(): IAuthState {
  return { ...state, user: state.user ? { ...state.user } : null }
}

export function isSignedIn(): boolean {
  return state.status === 'signed-in' && tokens !== null
}

export function getSessionGeneration(): number {
  return generation
}

// ---------------------------------------------------------------------------
// Tab storage
// ---------------------------------------------------------------------------

// Tab-scoped storage: a reload keeps the session, closing the tab does not.
function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

function dropStoredSession(): void {
  try {
    storage()?.removeItem(storageKey)
  } catch {
    /* Storage may be disabled. */
  }
}

function saveSession(): void {
  if (!tokens) return
  try {
    storage()?.setItem(storageKey, JSON.stringify({ ...tokens, user: state.user }))
  } catch {
    /* Storage may be disabled or full. */
  }
}

function readStoredSession(): StoredSession | null {
  let raw: string | null
  try {
    raw = storage()?.getItem(storageKey) ?? null
  } catch {
    return null
  }
  if (!raw) return null
  try {
    const data = record(JSON.parse(raw))
    const accessToken = data?.accessToken
    const refreshToken = data?.refreshToken
    const expiresAt = data?.expiresAt
    if (
      typeof accessToken !== 'string' ||
      !accessToken.trim() ||
      typeof refreshToken !== 'string' ||
      !refreshToken.trim() ||
      typeof expiresAt !== 'number' ||
      !Number.isFinite(expiresAt)
    ) {
      dropStoredSession()
      return null
    }
    let user: ICurrentUser | null = null
    if (data?.user !== null && data?.user !== undefined) {
      try {
        user = parseUser(data.user)
      } catch {
        user = null
      }
    }
    return { accessToken, refreshToken, expiresAt, user }
  } catch {
    dropStoredSession()
    return null
  }
}

function clearSession(notice = ''): void {
  generation++
  tokens = null
  dropStoredSession()
  notify({ status: 'signed-out', user: null, notice })
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

function parseTokens(value: unknown): ITokens {
  const data = record(value)
  const accessToken = data?.access_token
  const refreshToken = data?.refresh_token
  const expires = data?.expires
  if (
    typeof accessToken !== 'string' ||
    !accessToken.trim() ||
    typeof refreshToken !== 'string' ||
    !refreshToken.trim() ||
    typeof expires !== 'number' ||
    !Number.isFinite(expires) ||
    expires <= 0 ||
    !Number.isFinite(Date.now() + expires)
  ) {
    throw new Error('Respons sesi tidak valid.')
  }
  return { accessToken, refreshToken, expiresAt: Date.now() + expires }
}

function parseUser(value: unknown): ICurrentUser {
  const data = record(value)
  if (
    typeof data?.id !== 'string' ||
    !data.id.trim() ||
    (data.email !== null && data.email !== undefined && typeof data.email !== 'string')
  ) {
    throw new Error('Respons pengguna tidak valid.')
  }
  return {
    id: data.id,
    email: typeof data.email === 'string' ? data.email : null,
    role: data.role ?? null,
  }
}

function parsePermissions(value: unknown): TEffectivePermissions {
  const data = record(value)
  if (!data) throw new Error('Respons izin tidak valid.')
  const permissions: TEffectivePermissions = {}
  for (const [collection, rawActions] of Object.entries(data)) {
    const actions = record(rawActions)
    if (!actions) continue
    const parsed: Partial<Record<TPermissionAction, IEffectivePermission>> = {}
    for (const action of ['create', 'read', 'update', 'delete'] as const) {
      const entry = record(actions[action])
      if (!entry) continue
      const access = entry.access
      if (access !== 'none' && access !== 'partial' && access !== 'full') {
        throw new Error('Respons izin tidak lengkap.')
      }
      const fields = Array.isArray(entry.fields)
        ? entry.fields.filter((field): field is string => typeof field === 'string')
        : undefined
      parsed[action] = { access, ...(fields ? { fields } : {}) }
    }
    permissions[collection] = parsed
  }
  return permissions
}

// ---------------------------------------------------------------------------
// Authorized requests
// ---------------------------------------------------------------------------

function expired(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 401 ||
      (error.status === 403 && ['TOKEN_EXPIRED', 'INVALID_TOKEN'].includes(error.code)))
  )
}

function refresh(sessionGeneration: number): Promise<ITokens> {
  if (refreshInFlight?.generation === sessionGeneration) return refreshInFlight.promise
  const current = tokens
  if (!current || generation !== sessionGeneration) {
    return Promise.reject(new Error('Silakan masuk terlebih dahulu.'))
  }
  const promise = (async () => {
    try {
      const result = parseTokens(
        await request(ApiConstants.AUTH_REFRESH, {
          method: 'POST',
          body: JSON.stringify({ refresh_token: current.refreshToken, mode: 'json' }),
        }),
      )
      if (generation === sessionGeneration) {
        tokens = result
        saveSession()
      }
      return result
    } catch (error) {
      if (generation === sessionGeneration) clearSession('Sesi berakhir. Silakan masuk kembali.')
      throw error
    } finally {
      if (refreshInFlight?.generation === sessionGeneration) refreshInFlight = null
    }
  })()
  refreshInFlight = { generation: sessionGeneration, promise }
  return promise
}

/**
 * Sends a request. Anonymous unless `authenticated`; authenticated requests refresh the
 * token as needed and are discarded if the session changes while they are in flight.
 */
export async function apiRequest(
  path: string,
  init: RequestInit = {},
  authenticated = false,
  includeMeta = false,
  timeoutMs?: number,
): Promise<unknown> {
  if (!authenticated) return request(path, init, undefined, includeMeta, timeoutMs)
  const sessionGeneration = generation
  let current = tokens
  if (!current) throw new Error('Silakan masuk terlebih dahulu.')
  if (current.expiresAt <= Date.now() + 5_000) current = await refresh(sessionGeneration)
  if (generation !== sessionGeneration) throw new Error(sessionEnded)
  try {
    const result = await request(path, init, current.accessToken, includeMeta, timeoutMs)
    if (generation !== sessionGeneration) throw new Error(sessionEnded)
    return result
  } catch (error) {
    if (generation !== sessionGeneration) throw new Error(sessionEnded, { cause: error })
    const method = (init.method ?? 'GET').toUpperCase()
    if (!expired(error)) throw error
    if (!['GET', 'HEAD'].includes(method)) {
      clearSession('Sesi berakhir. Silakan masuk kembali.')
      throw error
    }
    const next =
      tokens?.accessToken !== current.accessToken && tokens
        ? tokens
        : await refresh(sessionGeneration)
    if (generation !== sessionGeneration) throw new Error(sessionEnded, { cause: error })
    try {
      const result = await request(path, init, next.accessToken, includeMeta, timeoutMs)
      if (generation !== sessionGeneration) throw new Error(sessionEnded, { cause: error })
      return result
    } catch (retryError) {
      if (generation === sessionGeneration && expired(retryError)) {
        clearSession('Sesi berakhir. Silakan masuk kembali.')
      }
      throw retryError
    }
  }
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export async function getEffectivePermissions(): Promise<TEffectivePermissions> {
  return parsePermissions(await apiRequest(ApiConstants.PERMISSIONS_ME, {}, true))
}

export async function getItemPermissions(
  collection: string,
  itemId: string | number,
): Promise<TEffectivePermissions> {
  if (!/^[a-z][a-z0-9_]*$/.test(collection) || !String(itemId).trim()) {
    throw new Error('Koleksi atau ID item tidak valid.')
  }
  return parsePermissions(
    await apiRequest(ApiConstants.PERMISSIONS_ME_ITEM(collection, itemId), {}, true),
  )
}

// ---------------------------------------------------------------------------
// Sign-in lifecycle
// ---------------------------------------------------------------------------

export async function login(email: string, password: string): Promise<void> {
  if (!email.trim() || !password) throw new Error('Email dan kata sandi wajib diisi.')
  if (state.status !== 'signed-out') throw new Error('Sesi lain sedang aktif.')
  const sessionGeneration = ++generation
  notify({ status: 'signing-in', user: null, notice: '' })
  try {
    let response: unknown
    try {
      response = await request(ApiConstants.AUTH_LOGIN, {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password, mode: 'json' }),
      })
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === 'INVALID_CREDENTIALS' || error.status === 401)
      ) {
        throw new Error('Email atau kata sandi tidak valid.', { cause: error })
      }
      throw error
    }
    const result = parseTokens(response)
    if (generation !== sessionGeneration) throw new Error('Proses masuk dibatalkan.')
    tokens = result
    const user = parseUser(await apiRequest(ApiConstants.USERS_ME, {}, true))
    if (generation !== sessionGeneration) throw new Error('Proses masuk dibatalkan.')
    notify({ status: 'signed-in', user, notice: '' })
    saveSession()
  } catch (error) {
    if (generation === sessionGeneration) clearSession()
    throw error
  }
}

export async function restoreSession(): Promise<void> {
  if (state.status !== 'signed-out') return
  const stored = readStoredSession()
  if (!stored) return
  const sessionGeneration = ++generation
  tokens = {
    accessToken: stored.accessToken,
    refreshToken: stored.refreshToken,
    expiresAt: stored.expiresAt,
  }
  notify({ status: 'signing-in', user: stored.user, notice: '' })
  try {
    if (stored.expiresAt <= Date.now() + 5_000) await refresh(sessionGeneration)
    const user = parseUser(await apiRequest(ApiConstants.USERS_ME, {}, true))
    if (generation !== sessionGeneration) return
    notify({ status: 'signed-in', user, notice: '' })
    saveSession()
  } catch {
    // A failed refresh already cleared the session and its stored copy.
    if (generation !== sessionGeneration) return
    clearSession('Sesi tersimpan berakhir. Silakan masuk kembali.')
  }
}

/** Re-reads the signed-in account, after it changed its own email. */
export async function reloadProfile(): Promise<void> {
  const sessionGeneration = generation
  const user = parseUser(await apiRequest(ApiConstants.USERS_ME, {}, true))
  if (generation !== sessionGeneration || state.status !== 'signed-in') return
  notify({ ...state, user })
  saveSession()
}

export async function logout(): Promise<void> {
  const current = tokens
  const pending = refreshInFlight?.generation === generation ? refreshInFlight.promise : null
  clearSession()
  if (!current) return
  let refreshToken = current.refreshToken
  let uncertain = false
  if (pending) {
    try {
      refreshToken = (await pending).refreshToken
    } catch {
      uncertain = true
    }
  }
  try {
    await request(ApiConstants.AUTH_LOGOUT, {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken, mode: 'json' }),
    })
    if (uncertain) throw new Error('Status sesi server tidak dapat dipastikan.')
  } catch {
    throw new Error(
      'Anda telah keluar dari perangkat ini, tetapi logout pada server tidak dapat dipastikan.',
    )
  }
}
