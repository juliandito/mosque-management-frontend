// #keuangan: port of KeuanganSection.astro + scripts/finance.ts. Filters are component state
// (any change returns to page 1); totals, chart and breakdowns use published rows only, while
// the table lists drafts for admin and staff (doc §1.2.8).
import { useCallback, useMemo, useState } from 'react'
import { SearchableSelect } from '@/components/ui/SearchableSelect'
import type { ISectionProps } from '@/constants/ViewConstants'
import { useAuthStore } from '@/store/useAuthStore'
import { useControlVisible } from '@/store/useManagementStore'
import { selectPublishedTransactions, usePortalStore } from '@/store/usePortalStore'
import { rupiah } from '@/utils/accounting'
import { jakartaParts } from '@/utils/islamic-dates'
import { CategoryBreakdown } from './components/CategoryBreakdown'
import { ExportDialog } from './components/ExportDialog'
import { FinanceActions } from './components/FinanceActions'
import { TransactionRows } from './components/TransactionsTable'
import { TrendChart } from './components/TrendChart'
import { useFinanceExport } from './hooks/useFinanceExport'
import { pageInfo, useTransactionsPage } from './hooks/useTransactionsPage'
import {
  MONTHS_LONG,
  categoryOptions,
  categoryShares,
  dayKey,
  filterTransactions,
  inPeriod,
  isExcluded,
  monthlySeries,
  periodLabel,
  periodRange,
  total,
  yearOptions,
  type IFinanceFilters,
} from './utils/finance'

export function KeuanganSection({ hidden }: ISectionProps) {
  const state = usePortalStore((store) => store.state)
  const dataSource = usePortalStore((store) => store.dataSource)
  const canReadDrafts = useAuthStore((store) => store.canReadDrafts)
  const [currentYear] = useState(() => jakartaParts().year)
  const [year, setYear] = useState(String(currentYear))
  const [month, setMonth] = useState('')
  const [type, setType] = useState('')
  const [via, setVia] = useState('')
  const [categoryChoice, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [exportOpen, setExportOpen] = useState(false)

  const published = useMemo(() => selectPublishedTransactions({ state }), [state])
  // Drafts count here (a manager's table lists them), so their years stay reachable.
  const years = useMemo(
    () => yearOptions(state.transactions, currentYear),
    [state.transactions, currentYear],
  )
  const categories = useMemo(
    () => categoryOptions(state.incomeCategoryNames, state.expenseCategoryNames, published),
    [state.incomeCategoryNames, state.expenseCategoryNames, published],
  )
  const categoryChoices = useMemo(
    () => [
      { value: '', label: 'Semua kategori' },
      ...categories.map((name) => ({ value: name, label: name })),
    ],
    [categories],
  )
  // A selected category that no longer exists falls back to "Semua kategori", as the select did.
  const category = categories.includes(categoryChoice) ? categoryChoice : ''
  const filters: IFinanceFilters = useMemo(
    () => ({ year, month, type, via, category, search }),
    [year, month, type, via, category, search],
  )
  const filtered = useMemo(() => filterTransactions(published, filters), [published, filters])
  const counted = useMemo(
    () => filtered.filter((tx) => !isExcluded(state.excludedCategoryNames, tx)),
    [filtered, state.excludedCategoryNames],
  )
  const period = periodRange(filters)
  const hasTransactions = state.transactions.some((tx) => inPeriod(tx, period))
  const balanceRows = published.filter((tx) => dayKey(tx) <= period.to)
  // The trend always shows the whole year, whichever month is selected.
  const series = useMemo(
    () =>
      monthlySeries(
        filterTransactions(published, { ...filters, month: '' }).filter(
          (tx) => !isExcluded(state.excludedCategoryNames, tx),
        ),
      ),
    [published, filters, state.excludedCategoryNames],
  )

  // Signing in or out changes what the table may list (drafts): start again from page 1.
  const [pagedWithDrafts, setPagedWithDrafts] = useState(canReadDrafts)
  if (pagedWithDrafts !== canReadDrafts) {
    setPagedWithDrafts(canReadDrafts)
    setPage(1)
  }

  const table = useTransactionsPage({
    filters,
    page,
    pageSize,
    dataSource,
    authenticated: canReadDrafts,
    filtered,
    revision: state,
    setPage,
    onError: () => setStatus('Tidak dapat memuat halaman transaksi. Coba muat ulang.'),
  })
  const info = pageInfo(table, page, pageSize)

  const onExported = useCallback((message: string) => {
    setExportOpen(false)
    setStatus(message)
  }, [])
  const exporter = useFinanceExport(onExported)

  const change =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  return (
    <section
      id="keuangan"
      className="finance-section"
      aria-labelledby="finance-heading"
      hidden={hidden}
    >
      <div className="section-heading finance-header">
        <h2 id="finance-heading">Rincian Keuangan</h2>
        <FinanceActions />
      </div>
      <p id="finance-status" role="status" aria-live="polite">
        {status}
      </p>
      <article className="card finance-trend">
        <div className="section-heading">
          <h3>Tren Bulanan Jan–Des</h3>
          <label>
            {'Tahun '}
            <select
              id="cy"
              aria-label="Tahun laporan"
              value={year}
              onChange={(event) => change(setYear)(event.target.value)}
            >
              {years.map((option) => (
                <option key={option.year} value={option.year}>
                  {option.hasData || !state.transactions.length
                    ? option.year
                    : `${option.year} (kosong)`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted finance-legend">
          <span className="income">● Pemasukan</span> ·{' '}
          <span className="expense">● Pengeluaran</span> (tanpa klasifikasi yang dikecualikan)
        </p>
        <TrendChart year={year} income={series.income} expense={series.expense} />
      </article>
      <div className="filters card">
        <label>
          {'Cari '}
          <input
            id="finance-search"
            type="search"
            placeholder="Cari keterangan transaksi"
            value={search}
            onChange={(event) => change(setSearch)(event.target.value)}
          />
        </label>
        <label>
          {'Bulan '}
          <select
            id="finance-month"
            aria-label="Bulan laporan"
            value={month}
            onChange={(event) => change(setMonth)(event.target.value)}
          >
            <option value="">Semua bulan</option>
            {MONTHS_LONG.map((label, index) => (
              <option key={label} value={String(index + 1).padStart(2, '0')}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {'Jenis '}
          <select
            id="finance-type"
            value={type}
            onChange={(event) => change(setType)(event.target.value)}
          >
            <option value="">Semua jenis</option>
            <option value="in">Pemasukan</option>
            <option value="out">Pengeluaran</option>
          </select>
        </label>
        <label>
          {'Via '}
          <select
            id="finance-via"
            value={via}
            onChange={(event) => change(setVia)(event.target.value)}
          >
            <option value="">Semua via</option>
            <option value="CASH">CASH</option>
            <option value="BRI">BRI</option>
          </select>
        </label>
        <div className="search-field">
          <label htmlFor="finance-category">Kategori</label>
          <SearchableSelect
            id="finance-category"
            options={categoryChoices}
            value={category}
            onChange={change(setCategory)}
          />
        </div>
        <p id="finance-period-note" className="muted finance-period-note" aria-live="polite">
          {hasTransactions || !state.transactions.length
            ? `Menampilkan ${periodLabel(filters)}.`
            : `Tidak ada transaksi pada ${periodLabel(filters)}.`}
        </p>
      </div>
      <div className="grid finance-totals sr-only" aria-label="Ringkasan keuangan">
        <article className="card">
          <p className="muted">Pemasukan laporan</p>
          <strong id="finance-income" className="income">
            {rupiah(total(counted, 'in'))}
          </strong>
        </article>
        <article className="card">
          <p className="muted">Pengeluaran laporan</p>
          <strong id="finance-expense" className="expense">
            {rupiah(total(counted, 'out'))}
          </strong>
        </article>
        <article className="card">
          <p className="muted">{`Saldo akhir ${periodLabel(filters)} (seluruh transaksi)`}</p>
          <strong id="finance-balance">
            {rupiah(total(balanceRows, 'in') - total(balanceRows, 'out'))}
          </strong>
        </article>
      </div>
      <div id="bc" className="card">
        <div className="section-heading">
          <h3>Sumber Pemasukan dan Klasifikasi Pengeluaran</h3>
        </div>
        <div className="grid finance-month-grid">
          <article className="card">
            <h3>Pemasukan per Sumber</h3>
            <CategoryBreakdown
              id="finance-month-in"
              rows={categoryShares(counted, 'in')}
              color="var(--in)"
            />
          </article>
          <article className="card">
            <h3>Pengeluaran per Klasifikasi</h3>
            <CategoryBreakdown
              id="finance-month-out"
              rows={categoryShares(counted, 'out')}
              color="var(--out)"
            />
          </article>
        </div>
      </div>
      <article className="card">
        <div className="section-heading">
          <h3>Rincian transaksi</h3>
          <div className="actions finance-table-actions">
            <label>
              {'Baris '}
              <select
                id="finance-page-size"
                value={String(pageSize)}
                onChange={(event) => change(setPageSize)(Number(event.target.value))}
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </label>
            <button
              id="finance-export"
              className="button"
              type="button"
              onClick={() => {
                exporter.setError('')
                setExportOpen(true)
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ verticalAlign: '-2px', marginRight: '5px' }}
              >
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path d="M14 3v4a1 1 0 0 0 1 1h4" />
                <path d="M11.5 21h-4.5a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v5m-5 6h7m-3 -3l3 3l-3 3" />
              </svg>
              Ekspor Excel
            </button>
          </div>
        </div>
        <button
          id="finance-retry"
          type="button"
          hidden={table.phase !== 'error'}
          onClick={table.retry}
        >
          Muat ulang transaksi
        </button>
        <div
          className="table-wrap finance-table-wrap"
          style={{ height: `${44 + pageSize * 58}px` }}
        >
          <table className="finance-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Transaksi</th>
                <th>Via</th>
                <th>Kategori</th>
                <th className="num">Nominal</th>
                <ActionsHeader />
              </tr>
            </thead>
            <TransactionRows
              table={table}
              page={page}
              pageSize={pageSize}
              excludedNames={state.excludedCategoryNames}
            />
          </table>
        </div>
        <div className="actions finance-pagination">
          <span id="finance-page" className="finance-page-info" aria-live="polite">
            {info.text}
          </span>
          <button
            id="finance-prev"
            className="button finance-page-btn"
            type="button"
            aria-label="Halaman sebelumnya"
            title="Halaman sebelumnya"
            disabled={info.prev}
            onClick={() => setPage(page - 1)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            id="finance-next"
            className="button finance-page-btn"
            type="button"
            aria-label="Halaman berikutnya"
            title="Halaman berikutnya"
            disabled={info.next}
            onClick={() => setPage(page + 1)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </article>
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        busy={exporter.busy}
        error={exporter.error}
        onSubmit={(request) => void exporter.run({ ...request, year, pageRows: table.rows })}
      />
    </section>
  )
}

function ActionsHeader() {
  const visible = useControlVisible('transactions', 'update')
  return (
    <th data-management-collection="transactions" data-management-action="update" hidden={!visible}>
      Aksi
    </th>
  )
}
