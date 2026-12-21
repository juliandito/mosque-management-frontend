// Accounts (`/users`), admin only: the Go API refuses everyone else. A new password, a role
// change and a deactivation end every session of that user on the server.
import { ApiConstants } from '@/constants/ApiConstants'
import { LIST_LIMIT_MAX } from '@/constants/CollectionConstants'
import type { IManagedUser, INewUser, IUserChange } from '@/interfaces/user.interfaces'
import { record } from './api'
import { apiRequest } from './session'

const MAX_PAGES = 100

export function parseManagedUser(value: unknown): IManagedUser {
  const row = record(value)
  if (
    typeof row?.id !== 'string' ||
    !row.id ||
    typeof row.email !== 'string' ||
    (row.role !== 'admin' && row.role !== 'staff') ||
    typeof row.is_active !== 'boolean'
  )
    throw new Error('Data pengguna tidak valid.')
  return {
    id: row.id,
    email: row.email,
    name: typeof row.name === 'string' && row.name.trim() ? row.name : null,
    role: row.role,
    isActive: row.is_active,
  }
}

/** Every account, by email. */
export async function listUsers(): Promise<IManagedUser[]> {
  const users: IManagedUser[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(LIST_LIMIT_MAX),
      sort: 'email,id',
    })
    const rows = await apiRequest(`${ApiConstants.USERS}?${query}`, {}, true)
    if (!Array.isArray(rows)) throw new Error('Respons data tidak valid.')
    users.push(...rows.map(parseManagedUser))
    if (rows.length < LIST_LIMIT_MAX) return users
  }
  throw new Error('Jumlah halaman data melebihi batas aman.')
}

export async function createUser(user: INewUser): Promise<void> {
  await apiRequest(ApiConstants.USERS, { method: 'POST', body: JSON.stringify(user) }, true)
}

export async function updateUser(id: string, change: IUserChange): Promise<void> {
  await apiRequest(ApiConstants.USER(id), { method: 'PATCH', body: JSON.stringify(change) }, true)
}

export async function deleteUser(id: string): Promise<void> {
  await apiRequest(ApiConstants.USER(id), { method: 'DELETE' }, true)
}
