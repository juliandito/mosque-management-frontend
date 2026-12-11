// Pure finance computations. Port of Astro scripts/finance.ts (`render`, `drawCategories`,
// the export handler). Callers pass published transactions only (doc §1.2.8).
import type { ITransaction } from '@/interfaces/portal.interfaces'
import { exactInteger } from '@/utils/accounting'

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]
export const MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export interface IFinanceFilters {
  year: string
  type: string
  via: string
  category: string
  search: string
}

export const dayKey = (tx: ITransaction) => String(tx.date).slice(0, 10)

export const total = (rows: ITransaction[], type: 'in' | 'out') =>
  rows.reduce((sum, tx) => sum + (tx.type === type ? exactInteger(tx.amount) : 0n), 0n)

export function isExcluded(excludedNames: string[], tx: ITransaction): boolean {
  return excludedNames.some(
    (category) =>
      category.trim().toLocaleLowerCase('id') === tx.category.trim().toLocaleLowerCase('id'),
  )
}

const newestFirst = (a: ITransaction, b: ITransaction) =>
  dayKey(b).localeCompare(dayKey(a)) ||
  String(b.id).localeCompare(String(a.id), 'en', { numeric: true })

export function yearOptions(transactions: ITransaction[], currentYear: number): string[] {
  return [...new Set([String(currentYear), ...transactions.map((tx) => dayKey(tx).slice(0, 4))])]
    .filter((year) => /^\d{4}$/.test(year))
    .sort()
    .reverse()
}

export function categoryOptions(
  incomeNames: string[],
  expenseNames: string[],
  transactions: ITransaction[],
): string[] {
  return [...new Set([...incomeNames, ...expenseNames, ...transactions.map((tx) => tx.category)])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'id'))
}

export function filterTransactions(
  transactions: ITransaction[],
  filters: IFinanceFilters,
): ITransaction[] {
  const query = filters.search.trim().toLocaleLowerCase('id')
  return transactions
    .filter(
      (tx) =>
        dayKey(tx).startsWith(`${filters.year}-`) &&
        (!filters.type || tx.type === filters.type) &&
        (!filters.via || tx.via === filters.via) &&
        (!filters.category || tx.category === filters.category) &&
        (!query || tx.description.toLocaleLowerCase('id').includes(query)),
    )
    .sort(newestFirst)
}

/** Server-side equivalent of `filterTransactions` (Go allow-listed fields only). */
export function serverFilter(filters: IFinanceFilters): Record<string, Record<string, unknown>> {
  const result: Record<string, Record<string, unknown>> = {
    date: { _gte: `${filters.year}-01-01`, _lte: `${filters.year}-12-31` },
  }
  if (filters.type) result.type = { _eq: filters.type }
  if (filters.via) result.via = { _eq: filters.via }
  if (filters.category) result.category = { _eq: filters.category }
  const query = filters.search.trim()
  if (query) result.description = { _icontains: query }
  return result
}

export function monthlySeries(counted: ITransaction[]): { income: bigint[]; expense: bigint[] } {
  const income = Array<bigint>(12).fill(0n)
  const expense = Array<bigint>(12).fill(0n)
  counted.forEach((tx) => {
    const month = Number(dayKey(tx).slice(5, 7)) - 1
    if (month >= 0 && month < 12)
      (tx.type === 'in' ? income : expense)[month] += exactInteger(tx.amount)
  })
  return { income, expense }
}

export interface ICategoryShare {
  category: string
  value: bigint
  percentage: number
}

export function categoryShares(counted: ITransaction[], type: 'in' | 'out'): ICategoryShare[] {
  const groups = new Map<string, { category: string; value: bigint }>()
  counted
    .filter((tx) => tx.type === type)
    .forEach((tx) => {
      const category = tx.category.trim() || 'Lain-lain'
      const key = category.toLocaleLowerCase('id')
      const group = groups.get(key) ?? { category, value: 0n }
      group.value += exactInteger(tx.amount)
      groups.set(key, group)
    })
  const rows = [...groups.values()].sort((a, b) =>
    b.value > a.value ? 1 : b.value < a.value ? -1 : a.category.localeCompare(b.category, 'id'),
  )
  const sum = rows.reduce((value, row) => value + row.value, 0n)
  return rows.map((row) => ({
    ...row,
    percentage: sum > 0n ? Number((row.value * 1_000_000n) / sum) / 10_000 : 0,
  }))
}

export function validExportDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) throw new Error('Tanggal harus berupa tanggal kalender yang valid.')
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error('Tanggal tidak valid.')
  }
  return value
}

export type TExportScope = 'page' | 'all' | 'month' | 'range'

export function exportRows(
  scope: TExportScope,
  pageRows: ITransaction[],
  allRows: ITransaction[],
  options: { year: string; month: string; from: string; to: string },
): ITransaction[] {
  let rows = scope === 'page' ? [...pageRows] : [...allRows]
  if (scope === 'month')
    rows = rows.filter((tx) => dayKey(tx).startsWith(`${options.year}-${options.month}-`))
  if (scope === 'range') {
    const from = validExportDate(options.from)
    const to = validExportDate(options.to)
    if (from > to) throw new Error('Tanggal awal harus sebelum atau sama dengan tanggal akhir.')
    rows = rows.filter((tx) => dayKey(tx) >= from && dayKey(tx) <= to)
  }
  rows.sort(newestFirst)
  if (!rows.length) throw new Error('Tidak ada transaksi untuk diekspor.')
  return rows
}

/** The Sheet1 array-of-arrays, exactly as the Astro export built it (template layout). */
export function exportAoa(
  rows: ITransaction[],
  excludedNames: string[],
  incomeNames: string[],
  expenseNames: string[],
): unknown[][] {
  const fmtDate = (d: string) => {
    const [y, m, day] = d.split('-')
    return `${Number(day)} ${MONTHS_LONG[Number(m) - 1]} ${y}`
  }
  const counted = rows.filter((tx) => !isExcluded(excludedNames, tx))
  const totalMasuk = Number(total(counted, 'in'))
  const totalKeluar = Number(total(counted, 'out'))
  const aoa: unknown[][] = []
  aoa.push(['', '', '', totalMasuk, totalKeluar, totalMasuk >= totalKeluar])
  aoa.push([
    'TANGGAL',
    'SOURCE',
    'KATEGORI',
    ' UANG MASUK ',
    ' UANG KELUAR ',
    'Keterangan',
    '',
    'KATEGORI',
  ])
  const sidebar: (string | undefined)[] = [
    'PEMASUKAN',
    ...new Set(incomeNames),
    '',
    'PENGELUARAN',
    ...new Set(expenseNames),
  ]
  for (let i = 0; i < Math.max(rows.length, sidebar.length); i++) {
    const tx = rows[i]
    const cat = sidebar[i]
    aoa.push([
      tx ? fmtDate(dayKey(tx)) : '',
      tx ? tx.via : '',
      tx ? tx.category : '',
      tx ? (tx.type === 'in' ? Number(tx.amount) : '') : '',
      tx ? (tx.type === 'out' ? Number(tx.amount) : '') : '',
      tx ? tx.description : '',
      '',
      cat ?? '',
    ])
  }
  return aoa
}
