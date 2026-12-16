/** One item of the backend error envelope (`errors[]`). `line`: workbook import row. */
export interface IApiErrorDetail {
  message: string
  code: string
  field?: string
  line?: number
}

/**
 * An HTTP failure from the API. `message` is the generic Indonesian status text; `code` is
 * `errors[0].extensions.code` when present and `details` holds every `errors[]` item, whose
 * messages only flows that expect user-facing backend text (the Excel import) display.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: IApiErrorDetail[]

  constructor(message: string, status: number, code: string, details: IApiErrorDetail[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/**
 * True when a write may or may not have reached the database: network failures,
 * timeouts and server errors. Definite rejections (validation, auth, not found, conflict,
 * unprocessable import rows, rate limit) are known outcomes.
 */
export function isUnknownMutationOutcome(error: unknown): boolean {
  if (error instanceof Error && 'status' in error) {
    const status = Number((error as Error & { status?: unknown }).status)
    return ![400, 401, 403, 404, 409, 422, 429].includes(status)
  }
  return (
    error instanceof TypeError ||
    (error instanceof Error && /terhubung|terlalu lama/i.test(error.message))
  )
}
