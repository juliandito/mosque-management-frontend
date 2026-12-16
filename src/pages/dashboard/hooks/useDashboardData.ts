// Port of `renderState` inputs (Astro scripts/dashboard.ts). Every figure uses published
// transactions only (doc §1.2.8); exclusions affect reports, never the account balances.
import { useMemo } from 'react'
import { usePortalStore, selectPublishedTransactions } from '@/store/usePortalStore'
import { balances, grouped, monthlyTotals } from '@/utils/accounting'

export function useDashboardFigures(date: string) {
  const state = usePortalStore((store) => store.state)
  return useMemo(() => {
    const month = date.slice(0, 7)
    const transactions = selectPublishedTransactions({ state })
    return {
      balance: balances(transactions),
      totals: monthlyTotals(transactions, state.excludedCategoryNames, month),
      categories: grouped(transactions, state.excludedCategoryNames, 'out', month),
    }
  }, [state, date])
}
