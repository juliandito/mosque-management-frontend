import { describe, expect, it } from 'vitest'
import type { ITransaction } from '@/interfaces/portal.interfaces'
import {
  categoryShares,
  exportAoa,
  exportRows,
  filterTransactions,
  monthlySeries,
  serverFilter,
  yearOptions,
} from './finance'

const tx = (
  id: number,
  date: string,
  type: 'in' | 'out',
  amount: string,
  category: string,
  description = '',
): ITransaction => ({
  id,
  date,
  type,
  via: 'BRI',
  amount,
  category,
  description,
})

// The Excel export converts with Number() exactly like Astro (precision loss is inherited).
const big = Number('9007199254740993')

const rows = [
  tx(1, '2026-01-05', 'in', '1000', 'Infaq', 'Kotak Jumat'),
  tx(2, '2026-01-06', 'out', '400', 'Operasional', 'Listrik'),
  tx(3, '2026-02-01', 'in', '9007199254740993', 'Donasi', 'Besar'),
  tx(4, '2025-12-31', 'in', '50', 'Saldo Awal'),
]

describe('finance helpers', () => {
  it('lists the current year plus every data year, newest first', () => {
    expect(yearOptions(rows, 2027)).toEqual(['2027', '2026', '2025'])
  })

  it('filters like the Astro table and mirrors the filter for the Go API', () => {
    const filters = { year: '2026', type: 'in', via: '', category: '', search: 'jumat' }
    expect(filterTransactions(rows, filters).map((row) => row.id)).toEqual([1])
    expect(serverFilter(filters)).toEqual({
      date: { _gte: '2026-01-01', _lte: '2026-12-31' },
      type: { _eq: 'in' },
      description: { _icontains: 'jumat' },
    })
  })

  it('keeps exact bigint totals per month and per category', () => {
    const counted = filterTransactions(rows, {
      year: '2026',
      type: '',
      via: '',
      category: '',
      search: '',
    })
    const series = monthlySeries(counted)
    expect(series.income[1]).toBe(9007199254740993n)
    expect(series.expense[0]).toBe(400n)
    expect(categoryShares(counted, 'in').map((row) => row.category)).toEqual(['Donasi', 'Infaq'])
  })

  it('builds the Sheet1 layout: summary, header, rows and the category sidebar', () => {
    const selected = exportRows('all', [], rows, { year: '2026', month: '01', from: '', to: '' })
    const aoa = exportAoa(selected, ['Saldo Awal'], ['Infaq', 'Donasi'], ['Operasional'])
    expect(aoa[0]).toEqual(['', '', '', 1000 + big, 400, true])
    expect(aoa[1][0]).toBe('TANGGAL')
    expect(aoa[2]).toEqual(['1 Februari 2026', 'BRI', 'Donasi', big, '', 'Besar', '', 'PEMASUKAN'])
    expect(aoa.map((row) => row[7])).toContain('PENGELUARAN')
    expect(() =>
      exportRows('range', [], rows, { year: '', month: '', from: '2026-02-30', to: '2026-03-01' }),
    ).toThrow('Tanggal tidak valid.')
  })
})
