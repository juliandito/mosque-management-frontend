// The finance table page. Port of `renderTable` (Astro scripts/finance.ts): server paging
// against the Go API (with the manager's token, so drafts are listed: doc §1.2.8), client paging
// over the demo data, a stale-response guard, and the "step back from an empty page" rule.
import { useEffect, useRef, useState } from 'react'
import type { ITransaction, TDataSource } from '@/interfaces/portal.interfaces'
import { listItemsPage } from '@/services/items.service'
import { serverFilter, type IFinanceFilters } from '../utils/finance'

export type TTablePhase = 'loading' | 'ready' | 'error'

export interface ITablePage {
  phase: TTablePhase
  rows: ITransaction[]
  filterCount: number | null
  error: string
}

interface IOptions {
  filters: IFinanceFilters
  page: number
  pageSize: number
  dataSource: TDataSource | null
  authenticated: boolean
  /** Demo-mode rows (already filtered and sorted). */
  filtered: ITransaction[]
  /** Changes whenever the portal data reloads, so the page is fetched again (Astro re-rendered). */
  revision: unknown
  setPage: (page: number) => void
  /** Called when a page fails to load (Astro set #finance-status then). */
  onError?: () => void
}

export function useTransactionsPage(options: IOptions): ITablePage & { retry: () => void } {
  const {
    filters,
    page,
    pageSize,
    dataSource,
    authenticated,
    filtered,
    revision,
    setPage,
    onError,
  } = options
  const [retryToken, setRetryToken] = useState(0)
  const filtersKey = JSON.stringify(filters)
  const inputs = [
    filtersKey,
    page,
    pageSize,
    dataSource,
    authenticated,
    filtered,
    revision,
    retryToken,
  ]
  // Each result remembers the inputs it was loaded for; anything else reads as "loading"
  // (Astro emptied the body and showed "Memuat halaman…" before every request).
  const [result, setResult] = useState<ITablePage & { inputs: unknown[] }>({
    ...LOADING,
    inputs: [],
  })
  const requestId = useRef(0)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  })

  useEffect(() => {
    const id = ++requestId.current
    const loadedFor = [
      filtersKey,
      page,
      pageSize,
      dataSource,
      authenticated,
      filtered,
      revision,
      retryToken,
    ]
    const load = async (): Promise<{ rows: ITransaction[]; filterCount: number | null }> => {
      if (dataSource === 'api') {
        const response = await listItemsPage<ITransaction>('transactions', {
          page,
          limit: pageSize,
          sort: '-date,-id',
          filter: serverFilter(JSON.parse(filtersKey) as IFinanceFilters),
          authenticated,
        })
        return { rows: response.data, filterCount: response.filterCount }
      }
      return {
        rows: filtered.slice((page - 1) * pageSize, page * pageSize),
        filterCount: filtered.length,
      }
    }
    load().then(
      ({ rows, filterCount }) => {
        if (id !== requestId.current) return
        if (rows.length === 0 && page > 1 && filterCount === null) {
          setPage(page - 1)
          return
        }
        setResult({ phase: 'ready', rows, filterCount, error: '', inputs: loadedFor })
      },
      (error: unknown) => {
        if (id !== requestId.current) return
        setResult({
          phase: 'error',
          rows: [],
          filterCount: null,
          error: error instanceof Error ? error.message : 'Kesalahan jaringan.',
          inputs: loadedFor,
        })
        onErrorRef.current?.()
      },
    )
  }, [
    filtersKey,
    page,
    pageSize,
    dataSource,
    authenticated,
    filtered,
    revision,
    retryToken,
    setPage,
  ])

  const current =
    result.inputs.length === inputs.length &&
    result.inputs.every((value, index) => Object.is(value, inputs[index]))
  const table: ITablePage = current
    ? {
        phase: result.phase,
        rows: result.rows,
        filterCount: result.filterCount,
        error: result.error,
      }
    : LOADING
  return { ...table, retry: () => setRetryToken((value) => value + 1) }
}

const LOADING: ITablePage = { phase: 'loading', rows: [], filterCount: null, error: '' }

/** Text and button states under the table (Astro `renderTable` tail). */
export function pageInfo(table: ITablePage, page: number, pageSize: number) {
  if (table.phase === 'loading') return { text: 'Memuat halaman…', prev: true, next: true }
  if (table.phase === 'error')
    return { text: 'Daftar transaksi tidak tersedia.', prev: true, next: true }
  const pages =
    table.filterCount === null ? null : Math.max(1, Math.ceil(table.filterCount / pageSize))
  return {
    text:
      pages === null
        ? `Halaman ${page}`
        : `Halaman ${page} dari ${pages} · ${table.filterCount} transaksi`,
    prev: page <= 1,
    next: pages === null ? table.rows.length < pageSize : page >= pages,
  }
}
