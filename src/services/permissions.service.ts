// Management permission checks. Port of mosque-management-client/src/lib/management-permissions.ts.
// The effective permission map is cached per session generation; every write re-checks the
// collection, action and fields (and the item, for `partial` access) before it is sent.
import { MANAGED_COLLECTIONS } from '@/constants/CollectionConstants'
import type {
  IEffectivePermission,
  TEffectivePermissions,
  TPermissionAction,
} from '@/interfaces/auth.interfaces'
import {
  getEffectivePermissions,
  getItemPermissions,
  getSessionGeneration,
  isSignedIn,
  subscribe,
} from './session'

let cached: { generation: number; promise: Promise<TEffectivePermissions> } | null = null

subscribe(() => {
  cached = null
})

export function clearPermissionCache(): void {
  cached = null
}

export async function currentPermissions(force = false): Promise<TEffectivePermissions> {
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
  const generation = getSessionGeneration()
  if (!force && cached?.generation === generation) return cached.promise
  const promise = getEffectivePermissions()
    .then((permissions) => {
      if (!isSignedIn() || getSessionGeneration() !== generation) {
        throw new Error('Sesi berubah. Muat ulang izin sebelum melanjutkan.')
      }
      return permissions
    })
    .catch((error: unknown) => {
      if (cached?.generation === generation) cached = null
      throw error
    })
  cached = { generation, promise }
  return promise
}

function permission(
  permissions: TEffectivePermissions,
  collection: string,
  action: TPermissionAction,
): IEffectivePermission {
  const value = permissions[collection]?.[action]
  if (!value || value.access === 'none') {
    throw new Error('Akun ini tidak memiliki izin untuk tindakan tersebut.')
  }
  return value
}

function assertFields(value: IEffectivePermission, fields: readonly string[]): void {
  if (
    fields.length &&
    (!value.fields ||
      (!value.fields.includes('*') && fields.some((field) => !value.fields?.includes(field))))
  ) {
    throw new Error('Sebagian kolom tidak diizinkan untuk akun ini.')
  }
}

export async function requirePermission(
  collection: string,
  action: TPermissionAction,
  options: { itemId?: string | number; fields?: readonly string[]; force?: boolean } = {},
): Promise<void> {
  if (!MANAGED_COLLECTIONS.includes(collection))
    throw new Error('Koleksi pengelolaan tidak diizinkan.')
  const generation = getSessionGeneration()
  const permissions = await currentPermissions(options.force)
  const rule = permission(permissions, collection, action)
  assertFields(rule, options.fields ?? [])
  if (rule.access === 'partial' && options.itemId !== undefined) {
    const itemPermissions = await getItemPermissions(collection, options.itemId)
    if (!isSignedIn() || getSessionGeneration() !== generation) {
      throw new Error('Sesi berubah. Silakan masuk kembali.')
    }
    assertFields(permission(itemPermissions, collection, action), options.fields ?? [])
  }
}

export async function hasManagementAccess(force = false): Promise<boolean> {
  if (!isSignedIn()) return false
  const permissions = await currentPermissions(force)
  return MANAGED_COLLECTIONS.some((collection) =>
    (['create', 'update', 'delete'] as const).some(
      (action) =>
        permissions[collection]?.[action]?.access !== undefined &&
        permissions[collection]?.[action]?.access !== 'none',
    ),
  )
}

/** Item-level check that never throws: true if the session may act on this item. */
export async function itemAllowed(
  permissions: TEffectivePermissions | null,
  collection: string,
  action: TPermissionAction,
  itemId: string | number,
): Promise<boolean> {
  const level = permissions?.[collection]?.[action]?.access ?? 'none'
  if (level === 'none') return false
  if (level === 'full') return true
  const itemPermissions = await getItemPermissions(collection, itemId)
  const access = itemPermissions[collection]?.[action]?.access
  return access !== undefined && access !== 'none'
}
