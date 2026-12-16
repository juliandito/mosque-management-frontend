// Generic `/items/<collection>` access for the Go backend (E8–E12). Port of the CRUD half of
// mosque-management-client/src/lib/api.ts, plus Go allow-list checks: a query on a field the
// backend cannot sort/filter fails here with a clear message instead of a 400 INVALID_QUERY.
import { ApiConstants } from '@/constants/ApiConstants'
import {
  COLLECTIONS,
  LIST_LIMIT_MAX,
  isCollection,
  type TCollection,
} from '@/constants/CollectionConstants'
import type { TItemId } from '@/interfaces/portal.interfaces'
import { record } from './api'
import { apiRequest, isSignedIn } from './session'

type Row = Record<string, unknown>

export type TListFilter = Record<string, Record<string, unknown>>

export interface IListOptions {
  page?: number
  limit?: number
  sort?: string
  filter?: TListFilter
  authenticated?: boolean
}

export interface IListPage<T> {
  data: T[]
  /** `meta.filter_count`: rows matching the filter before paging, or null if absent. */
  filterCount: number | null
}

const MAX_PAGES = 10_000

export function collection(value: string): TCollection {
  if (!isCollection(value)) throw new Error('Jenis data tidak diizinkan.')
  return value
}

function validItemId(value: unknown): TItemId | null {
  return typeof value === 'string' && value.trim()
    ? value
    : typeof value === 'number' && Number.isSafeInteger(value)
      ? value
      : null
}

export function rows(value: unknown): Row[] {
  if (!Array.isArray(value)) throw new Error('Respons data tidak valid.')
  return value.map((item) => {
    const row = record(item)
    if (!row) throw new Error('Respons data berisi baris yang tidak valid.')
    return row
  })
}

/** Rejects fields outside the collection's editable allow-list (the Go decoder would 400). */
export function cleanPayload(
  allowed: readonly string[],
  value: Record<string, unknown>,
): Record<string, unknown> {
  const entries = Object.entries(value)
  const invalid = entries.find(([field]) => !allowed.includes(field))
  if (invalid) throw new Error(`Kolom ${invalid[0]} tidak dapat disimpan.`)
  return Object.fromEntries(entries)
}

function itemPath(name: TCollection, itemId?: TItemId): string {
  if (itemId === undefined) return ApiConstants.ITEMS(name)
  if (validItemId(itemId) === null) throw new Error('ID item tidak valid.')
  return ApiConstants.ITEM(name, itemId)
}

export function queryString(name: TCollection, options: IListOptions): string {
  const params = new URLSearchParams()
  const page = options.page ?? 1
  const limit = options.limit ?? LIST_LIMIT_MAX
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > LIST_LIMIT_MAX
  ) {
    throw new Error('Halaman atau batas data tidak valid.')
  }
  params.set('page', String(page))
  params.set('limit', String(limit))
  const sort = (options.sort ?? 'id')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  if (!sort.some((value) => value.replace(/^-/, '') === 'id')) sort.push('id')
  const sortable: readonly string[] = COLLECTIONS[name].sortable
  const filterable: readonly string[] = COLLECTIONS[name].filterable
  for (const value of sort) {
    if (!sortable.includes(value.replace(/^-/, '')))
      throw new Error(`Kolom ${value} tidak dapat diurutkan.`)
  }
  params.set('sort', sort.join(','))
  for (const [field, operators] of Object.entries(options.filter ?? {})) {
    if (!filterable.includes(field)) throw new Error(`Kolom ${field} tidak dapat difilter.`)
    for (const [operator, value] of Object.entries(operators)) {
      params.set(`filter[${field}][${operator}]`, String(value))
    }
  }
  return params.toString()
}

export async function listItemsPage<T = Row>(
  name: string,
  options: IListOptions = {},
): Promise<IListPage<T>> {
  const itemCollection = collection(name)
  const envelope = record(
    await apiRequest(
      `${itemPath(itemCollection)}?${queryString(itemCollection, options)}&meta=filter_count`,
      {},
      options.authenticated ?? false,
      true,
    ),
  )
  if (!envelope || !('data' in envelope)) throw new Error('Respons halaman data tidak valid.')
  const meta = record(envelope.meta)
  const filterCount =
    typeof meta?.filter_count === 'number' && Number.isSafeInteger(meta.filter_count)
      ? meta.filter_count
      : null
  return { data: rows(envelope.data) as T[], filterCount }
}

export async function listItems<T = Row>(name: string, options: IListOptions = {}): Promise<T[]> {
  return (await listItemsPage<T>(name, options)).data
}

/** Reads every page (limit 100 by default) until a short page. */
export async function listAllItems<T = Row>(
  name: string,
  options: Omit<IListOptions, 'page'> = {},
): Promise<T[]> {
  const itemCollection = collection(name)
  const limit = options.limit ?? LIST_LIMIT_MAX
  const all: T[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await listItems<T>(itemCollection, { ...options, page, limit })
    all.push(...batch)
    if (batch.length < limit) return all
  }
  throw new Error('Jumlah halaman data melebihi batas aman.')
}

export async function readItem(
  name: string,
  itemId: TItemId,
  authenticated = true,
): Promise<unknown> {
  return apiRequest(itemPath(collection(name), itemId), {}, authenticated)
}

export async function createItem(name: string, data: Record<string, unknown>): Promise<unknown> {
  const itemCollection = collection(name)
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
  const body = JSON.stringify(cleanPayload(COLLECTIONS[itemCollection].editableFields, data))
  return apiRequest(itemPath(itemCollection), { method: 'POST', body }, true)
}

export async function updateItem(
  name: string,
  itemId: TItemId,
  data: Record<string, unknown>,
): Promise<unknown> {
  const itemCollection = collection(name)
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
  const body = JSON.stringify(cleanPayload(COLLECTIONS[itemCollection].editableFields, data))
  return apiRequest(itemPath(itemCollection, itemId), { method: 'PATCH', body }, true)
}

export async function deleteItem(name: string, itemId: TItemId): Promise<void> {
  const itemCollection = collection(name)
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
  await apiRequest(itemPath(itemCollection, itemId), { method: 'DELETE' }, true)
}
