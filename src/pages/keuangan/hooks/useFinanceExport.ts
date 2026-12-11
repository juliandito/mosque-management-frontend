// "Ekspor Excel": port of the export submit handler. Drafts are never exported (doc §1.2.8).
import { useCallback, useState } from 'react'
import type { ITransaction } from '@/interfaces/portal.interfaces'
import { publishedTransactions } from '@/services/portal.service'
import { usePortalStore } from '@/store/usePortalStore'
import { downloadBlob } from '@/utils/browser'
import { exportAoa, exportRows, type TExportScope } from '../utils/finance'

export interface IExportRequest {
  scope: TExportScope
  year: string
  month: string
  from: string
  to: string
  pageRows: ITransaction[]
}

export function useFinanceExport(onDone: (message: string) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = useCallback(
    async (request: IExportRequest): Promise<boolean> => {
      if (busy) return false
      setBusy(true)
      setError('')
      try {
        const { state } = usePortalStore.getState()
        const rows = exportRows(
          request.scope,
          publishedTransactions(request.pageRows),
          publishedTransactions(state.transactions),
          request,
        )
        const xlsx = await import('@e965/xlsx')
        const workbook = xlsx.utils.book_new()
        const aoa = exportAoa(
          rows,
          state.excludedCategoryNames,
          state.incomeCategoryNames,
          state.expenseCategoryNames,
        )
        xlsx.utils.book_append_sheet(workbook, xlsx.utils.aoa_to_sheet(aoa), 'Sheet1')
        const bytes = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
        downloadBlob(
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
          `keuangan-${request.year}-${request.scope}.xlsx`,
        )
        onDone(`Ekspor ${rows.length} transaksi berhasil disiapkan.`)
        return true
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Ekspor gagal.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [busy, onDone],
  )

  return { run, busy, error, setError }
}
