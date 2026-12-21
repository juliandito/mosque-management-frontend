// The registered khotibs (`/items/khotibs`). Schedules store the khotib's name, not an id, so
// names are matched the way the Go API does: ignoring case and outer spaces.
import type { IRegisteredKhotib, TItemId } from '@/interfaces/portal.interfaces'
import { listAllItems } from './items.service'

export const khotibNameKey = (name: string): string => name.trim().toLowerCase()

export function toRegisteredKhotib(row: Record<string, unknown>): IRegisteredKhotib {
  const name = typeof row.name === 'string' ? row.name.trim() : ''
  if ((typeof row.id !== 'string' && typeof row.id !== 'number') || !name)
    throw new Error('Data khotib tidak valid.')
  return { id: row.id as TItemId, name }
}

export function sortKhotibs(khotibs: readonly IRegisteredKhotib[]): IRegisteredKhotib[] {
  return [...khotibs].sort((a, b) => a.name.localeCompare(b.name, 'id'))
}

/** Every registered khotib by name, read with the admin session. */
export async function listKhotibs(): Promise<IRegisteredKhotib[]> {
  const rows = await listAllItems<Record<string, unknown>>('khotibs', {
    authenticated: true,
    sort: 'name,id',
  })
  return sortKhotibs(rows.map(toRegisteredKhotib))
}
