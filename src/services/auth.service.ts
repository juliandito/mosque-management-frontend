// Public auth API for stores and hooks. The implementation lives in session.ts, which UI
// code may not import directly (see eslint.config.js).
export {
  apiRequest,
  getAuthState,
  getEffectivePermissions,
  getItemPermissions,
  getSessionGeneration,
  isSignedIn,
  login,
  logout,
  reloadProfile,
  restoreSession,
  subscribe,
} from './session'
export { ApiError, isApiError, isUnknownMutationOutcome } from './api-error'
export type { IApiErrorDetail } from './api-error'
export { apiBaseUrl } from './api'
