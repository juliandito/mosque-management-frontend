// The single HTTP transport. Every request to the Go backend goes through `request()`.
//
// It deliberately uses `fetch` directly (not axios): `credentials: 'omit'`, `redirect: 'error'`
// and no extra request headers, so browsers never send a header the backend CORS policy does
// not allow. Port of mosque-management-client/src/lib/auth.ts `request()`.
import { ApiError, type IApiErrorDetail } from './api-error'

type Row = Record<string, unknown>

const REQUEST_TIMEOUT_MS = 10_000

function configuredUrl(): string {
  return (import.meta.env.VITE_API_URL ?? '').trim()
}

export function record(value: unknown): Row | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Row)
    : null
}

/**
 * The validated API origin (without trailing slash), or `null` when none is configured:
 * the portal then runs on its labelled demo data.
 */
export function apiBaseUrl(): string | null {
  const configured = configuredUrl()
  if (!configured) return null
  let url: URL
  try {
    url = new URL(configured)
  } catch {
    throw new Error('Alamat server tidak valid.')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Alamat server harus HTTP/HTTPS tanpa kredensial.')
  }
  if (url.search || url.hash)
    throw new Error('Alamat server tidak boleh berisi query atau fragment.')
  return url.href.replace(/\/+$/, '')
}

/** One `errors[]` item of the backend error envelope. */
function errorDetail(value: unknown): IApiErrorDetail {
  const item = record(value)
  const extensions = record(item?.extensions)
  const detail: IApiErrorDetail = {
    message: typeof item?.message === 'string' ? item.message : '',
    code: typeof extensions?.code === 'string' ? extensions.code : '',
  }
  if (typeof extensions?.field === 'string') detail.field = extensions.field
  if (typeof extensions?.line === 'number') detail.line = extensions.line
  return detail
}

function statusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Data tidak dapat disimpan. Periksa isian dan formatnya.'
    case 401:
      return 'Sesi tidak berlaku. Silakan masuk kembali.'
    case 403:
      return 'Akses ditolak. Akun ini tidak memiliki izin untuk tindakan tersebut.'
    case 404:
      return 'Data tidak ditemukan atau tidak dapat diakses.'
    case 409:
      return 'Data bertentangan dengan perubahan lain atau nilai yang harus unik.'
    case 429:
      return 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.'
    default:
      return `Permintaan gagal (${status}).`
  }
}

/**
 * Sends one request. Resolves with the envelope's `data` (or the whole envelope when
 * `includeMeta`), `undefined` for 204, and rejects with ApiError / a user-facing Error.
 */
export async function request(
  path: string,
  init: RequestInit = {},
  accessToken?: string,
  includeMeta = false,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<unknown> {
  const base = apiBaseUrl()
  if (!base) throw new Error('Server data belum dikonfigurasi.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let response: Response
    try {
      const headers = new Headers(init.headers)
      headers.set('Accept', 'application/json')
      // FormData (multipart upload): the browser sets Content-Type with the boundary.
      if (init.body && !(init.body instanceof FormData))
        headers.set('Content-Type', 'application/json')
      if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
      response = await fetch(`${base}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
        credentials: 'omit',
        redirect: 'error',
      })
    } catch {
      throw new Error(
        controller.signal.aborted
          ? 'Server terlalu lama merespons. Periksa koneksi sebelum mengulangi tindakan.'
          : 'Tidak dapat terhubung ke server. Periksa jaringan dan konfigurasi.',
      )
    }
    if (!response.ok) {
      let details: IApiErrorDetail[] = []
      try {
        const body = record(await response.json())
        const errors = Array.isArray(body?.errors) ? body.errors : []
        details = errors.map(errorDetail)
      } catch {
        // HTTP status still identifies the failure when an error body is not JSON.
      }
      throw new ApiError(
        statusMessage(response.status),
        response.status,
        details[0]?.code ?? '',
        details,
      )
    }
    if (response.status === 204) return undefined
    let payload: Row | null
    try {
      payload = record(await response.json())
    } catch {
      throw new Error('Respons server tidak valid.')
    }
    if (!payload || !('data' in payload)) throw new Error('Respons server tidak valid.')
    return includeMeta ? payload : payload.data
  } finally {
    clearTimeout(timeout)
  }
}
