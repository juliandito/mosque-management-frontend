// Portal data store. Port of mosque-management-client/src/lib/store.ts plus the draft rules
// of migration doc §1.2.8: an admin reads with the token (drafts included); on sign-out the
// drafts are dropped at once and the portal is refetched anonymously.
import { create } from 'zustand'
import type { IPortalState, ITransaction, TDataSource } from '@/interfaces/portal.interfaces'
import { getAuthState, subscribe } from '@/services/auth.service'
import { emptyPortalState, loadPortalState, publishedTransactions } from '@/services/portal.service'
import { isAdminUser } from './useAuthStore'

export type TPortalStatus = 'loading' | 'ready' | 'error'

interface IPortalStore {
  state: IPortalState
  status: TPortalStatus
  error: string
  dataSource: TDataSource | null
  refresh: () => Promise<void>
  replaceTransactions: (transactions: ITransaction[]) => void
}

let refreshId = 0

function currentlyAdmin(): boolean {
  const auth = getAuthState()
  return isAdminUser(auth.status, auth.user)
}

export const usePortalStore = create<IPortalStore>()((set) => ({
  state: emptyPortalState,
  status: 'loading',
  error: '',
  dataSource: null,
  refresh: async () => {
    const requestId = ++refreshId
    set({ status: 'loading', error: '' })
    try {
      const { state, source } = await loadPortalState({ authenticated: currentlyAdmin() })
      if (requestId !== refreshId) return
      if (typeof document !== 'undefined') document.documentElement.dataset.dataSource = source
      set({ state, status: 'ready', dataSource: source })
    } catch (error) {
      if (requestId !== refreshId) return
      set({
        status: 'error',
        error: error instanceof Error ? error.message : 'Data tidak dapat dimuat.',
      })
      throw error
    }
  },
  replaceTransactions: (transactions) =>
    set((store) => ({ state: { ...store.state, transactions } })),
}))

/** Every total, chart, export and announcement reads this; only the finance table sees drafts. */
export function selectPublishedTransactions(store: Pick<IPortalStore, 'state'>): ITransaction[] {
  return publishedTransactions(store.state.transactions)
}

/**
 * Refetches when admin access changes. Called once at boot; returns the unsubscribe.
 * Losing admin strips drafts synchronously, before the anonymous refetch, so they never stay
 * on screen; the refresh id makes any in-flight authenticated response land nowhere.
 */
export function startPortalSessionSync(): () => void {
  let wasAdmin = currentlyAdmin()
  return subscribe(() => {
    const admin = currentlyAdmin()
    if (admin === wasAdmin) return
    wasAdmin = admin
    if (!admin) {
      const { state } = usePortalStore.getState()
      usePortalStore.setState({
        state: { ...state, transactions: publishedTransactions(state.transactions) },
      })
    }
    void usePortalStore
      .getState()
      .refresh()
      .catch(() => undefined)
  })
}
