// Mirrors the session (services/session.ts) into React. The session module stays the single
// source of truth; this store only re-publishes its state and exposes the auth actions.
import { create } from 'zustand'
import type { IAuthState, ICurrentUser } from '@/interfaces/auth.interfaces'
import {
  getAuthState,
  login,
  logout,
  reloadProfile,
  restoreSession,
  subscribe,
} from '@/services/auth.service'

interface IAuthStore extends IAuthState {
  /** Signed in with the Go `admin` role: may manage users and app settings. */
  isAdmin: boolean
  /** Signed in with a role that edits content: reads include draft transactions. */
  canReadDrafts: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  restore: () => Promise<void>
  reloadProfile: () => Promise<void>
}

export function isAdminUser(status: IAuthState['status'], user: ICurrentUser | null): boolean {
  return status === 'signed-in' && user?.role === 'admin'
}

export function canUserReadDrafts(
  status: IAuthState['status'],
  user: ICurrentUser | null,
): boolean {
  return status === 'signed-in' && (user?.role === 'admin' || user?.role === 'staff')
}

function snapshot(): IAuthState & Pick<IAuthStore, 'isAdmin' | 'canReadDrafts'> {
  const state = getAuthState()
  return {
    ...state,
    isAdmin: isAdminUser(state.status, state.user),
    canReadDrafts: canUserReadDrafts(state.status, state.user),
  }
}

export const useAuthStore = create<IAuthStore>()(() => ({
  ...snapshot(),
  login,
  logout,
  restore: restoreSession,
  reloadProfile,
}))

subscribe(() => useAuthStore.setState(snapshot()))
