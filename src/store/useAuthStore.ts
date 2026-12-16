// Mirrors the session (services/session.ts) into React. The session module stays the single
// source of truth; this store only re-publishes its state and exposes the auth actions.
import { create } from 'zustand'
import type { IAuthState, ICurrentUser } from '@/interfaces/auth.interfaces'
import { getAuthState, login, logout, restoreSession, subscribe } from '@/services/auth.service'

interface IAuthStore extends IAuthState {
  /** Signed in with the Go `admin` role: reads include draft transactions (doc §1.2.8). */
  isAdmin: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  restore: () => Promise<void>
}

export function isAdminUser(status: IAuthState['status'], user: ICurrentUser | null): boolean {
  return status === 'signed-in' && user?.role === 'admin'
}

function snapshot(): IAuthState & { isAdmin: boolean } {
  const state = getAuthState()
  return { ...state, isAdmin: isAdminUser(state.status, state.user) }
}

export const useAuthStore = create<IAuthStore>()(() => ({
  ...snapshot(),
  login,
  logout,
  restore: restoreSession,
}))

subscribe(() => useAuthStore.setState(snapshot()))
