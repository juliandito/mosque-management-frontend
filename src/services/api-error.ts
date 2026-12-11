/** An HTTP failure from the API. `code` is `errors[0].extensions.code` when present. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/**
 * True when a write may or may not have reached the database: network failures,
 * timeouts and server errors. Definite rejections (validation, auth, not found, conflict,
 * rate limit) are known outcomes.
 */
export function isUnknownMutationOutcome(error: unknown): boolean {
  if (error instanceof Error && 'status' in error) {
    const status = Number((error as Error & { status?: unknown }).status)
    return ![400, 401, 403, 404, 409, 429].includes(status)
  }
  return (
    error instanceof TypeError ||
    (error instanceof Error && /terhubung|terlalu lama/i.test(error.message))
  )
}
