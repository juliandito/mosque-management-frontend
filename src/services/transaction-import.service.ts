// Excel import of transactions (E15, migration doc §8). The Go backend parses and validates
// the workbook; this service only uploads it and maps the result.
import { ApiConstants } from '@/constants/ApiConstants'
import type {
  ITransactionImportApiResult,
  ITransactionImportResult,
  ITransactionImportRow,
} from '@/interfaces/portal.interfaces'
import { record } from './api'
import { apiRequest, isSignedIn } from './session'

/** Parsing up to 5 MB / 500 rows server-side can take longer than the default 10 s. */
const IMPORT_TIMEOUT_MS = 60_000

export interface ITransactionImportOptions {
  /** Validate only; nothing is written. */
  dryRun: boolean
  /** Also save rows reported as duplicates (commit only). */
  includeDuplicates?: boolean
}

function invalid(): never {
  throw new Error('Respons impor tidak valid.')
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : invalid()
}

function toRow(value: unknown): ITransactionImportRow {
  const row = record(value) ?? invalid()
  const amount = String(row.amount ?? '')
  if (
    typeof row.line !== 'number' ||
    typeof row.date !== 'string' ||
    (row.type !== 'in' && row.type !== 'out') ||
    !/^\d+$/.test(amount)
  ) {
    invalid()
  }
  return {
    line: row.line,
    date: row.date,
    type: row.type,
    via: String(row.via ?? ''),
    category: String(row.category ?? ''),
    description: String(row.description ?? ''),
    amount,
    reason: row.reason === 'file' ? 'file' : 'existing',
  }
}

export function toImportResult(value: unknown): ITransactionImportResult {
  const data = (record(value) ?? invalid()) as Partial<
    Record<keyof ITransactionImportApiResult, unknown>
  >
  if (!Array.isArray(data.duplicate_rows)) invalid()
  return {
    dryRun: data.dry_run === true,
    total: count(data.total),
    fresh: count(data.new),
    duplicates: count(data.duplicates),
    saved: count(data.saved),
    duplicateRows: data.duplicate_rows.map(toRow),
  }
}

/** Uploads the workbook as multipart/form-data (the browser sets the boundary header). */
export async function uploadTransactionImport(
  file: File,
  options: ITransactionImportOptions,
): Promise<ITransactionImportResult> {
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
  const body = new FormData()
  body.append('file', file, file.name)
  body.append('dry_run', String(options.dryRun))
  body.append('include_duplicates', String(Boolean(options.includeDuplicates)))
  const data = await apiRequest(
    ApiConstants.TRANSACTIONS_IMPORT,
    { method: 'POST', body },
    true,
    false,
    IMPORT_TIMEOUT_MS,
  )
  return toImportResult(data)
}
