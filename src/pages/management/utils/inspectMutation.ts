// Reconcile an uncertain write (doc §9c). Port of `inspectPendingMutation`, with the create
// lookup restricted to Go filterable fields (Astro filtered on every payload key, which the
// Go API rejects with 400 INVALID_QUERY); the whole payload is still compared client-side.
import { resourceFor } from '@/constants/ResourceConstants'
import type { TCollection } from '@/constants/CollectionConstants'
import type { TItemId } from '@/interfaces/portal.interfaces'
import { isApiError } from '@/services/auth.service'
import { listAllItems, readItem, type TListFilter } from '@/services/items.service'

type Row = Record<string, unknown>

export interface IPendingMutation {
  action: 'create' | 'update' | 'delete'
  collection: TCollection
  id?: TItemId
  payload?: Record<string, unknown>
  original?: Row
}

export function sameValue(actual: unknown, expected: unknown): boolean {
  if (expected === '' && (actual === null || actual === undefined)) return true
  if (actual === null || actual === undefined || expected === null || expected === undefined) {
    return (
      (actual === null || actual === undefined) && (expected === null || expected === undefined)
    )
  }
  return String(actual) === String(expected)
}

/** The `_eq` filter used to find a create whose outcome is unknown. */
export function reconcileFilter(
  collection: TCollection,
  payload: Record<string, unknown>,
): TListFilter {
  const fields = resourceFor(collection)?.reconcileFilter ?? []
  return Object.fromEntries(
    Object.entries(payload)
      .filter(
        ([key, value]) =>
          fields.includes(key) && value !== '' && value !== null && value !== undefined,
      )
      .map(([key, value]) => [key, { _eq: value }]),
  )
}

function row(value: unknown): Row {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Data tidak valid.')
  return value as Row
}

export async function inspectMutation(
  mutation: IPendingMutation,
): Promise<'applied' | 'not-applied'> {
  if (mutation.action === 'create') {
    const payload = mutation.payload ?? {}
    const matches = await listAllItems<Row>(mutation.collection, {
      authenticated: true,
      filter: reconcileFilter(mutation.collection, payload),
    })
    return matches.some((item) =>
      Object.entries(payload).every(([key, value]) => sameValue(item[key], value)),
    )
      ? 'applied'
      : 'not-applied'
  }
  if (mutation.id === undefined) throw new Error('ID perubahan yang belum pasti tidak tersedia.')
  if (mutation.action === 'delete') {
    try {
      await readItem(mutation.collection, mutation.id, true)
      return 'not-applied'
    } catch (error) {
      if (isApiError(error) && error.status === 404) return 'applied'
      throw error
    }
  }
  const current = row(await readItem(mutation.collection, mutation.id, true))
  const payload = mutation.payload ?? {}
  if (Object.entries(payload).every(([key, value]) => sameValue(current[key], value)))
    return 'applied'
  if (
    mutation.original &&
    Object.keys(payload).every((key) => sameValue(current[key], mutation.original?.[key]))
  ) {
    return 'not-applied'
  }
  throw new Error(
    'Data saat ini berbeda dari data sebelum dan sesudah perubahan. Periksa item sebelum melanjutkan.',
  )
}
