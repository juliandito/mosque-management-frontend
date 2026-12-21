// Every Go backend endpoint path the app calls (docs/astro-to-react-migration.md §1.2.3).
// No endpoint string may appear anywhere else. The origin comes from VITE_API_URL in
// services/api.ts, so these are paths only.
import type { TCollection } from './CollectionConstants'
import type { TItemId } from '@/interfaces/portal.interfaces'

const id = (value: TItemId) => encodeURIComponent(String(value))

export class ApiConstants {
  // Health (E1)
  static readonly HEALTH = '/server/health'

  // Auth (E2–E5)
  static readonly AUTH_LOGIN = '/auth/login'
  static readonly AUTH_REFRESH = '/auth/refresh'
  static readonly AUTH_LOGOUT = '/auth/logout'
  static readonly USERS_ME = '/users/me?fields=id,email,role'

  // Accounts, admin only
  static readonly USERS = '/users'
  static readonly USER = (userId: string) => `${ApiConstants.USERS}/${id(userId)}`

  // Effective permissions (E6–E7)
  static readonly PERMISSIONS_ME = '/permissions/me'
  static readonly PERMISSIONS_ME_ITEM = (collection: string, itemId: TItemId) =>
    `${ApiConstants.PERMISSIONS_ME}/${encodeURIComponent(collection)}/${id(itemId)}`

  // Collections (E8–E12)
  static readonly ITEMS = (collection: TCollection) => `/items/${collection}`
  static readonly ITEM = (collection: TCollection, itemId: TItemId) =>
    `${ApiConstants.ITEMS(collection)}/${id(itemId)}`

  // Settings singleton (E13–E14)
  static readonly APP_SETTINGS = '/items/app_settings'

  // Excel workbook import, multipart (E15, migration doc §8)
  static readonly TRANSACTIONS_IMPORT = '/items/transactions/import'
}
