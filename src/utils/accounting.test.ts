import { describe, expect, it } from 'vitest'
import { announcementTotals, balances, exactInteger, grouped, monthlyTotals } from './accounting'
import type { ITransaction as Transaction } from '@/interfaces/portal.interfaces'

const transactions: Transaction[] = [
  {
    id: 1,
    date: '2025-12-31',
    type: 'in',
    via: 'BRI',
    amount: '9007199254740993',
    category: 'Saldo Awal',
    description: 'Saldo awal',
  },
  {
    id: 2,
    date: '2026-01-02',
    type: 'in',
    via: 'CASH',
    amount: '10000000000000001',
    category: 'Kotak Infaq',
    description: 'Infaq Jumat',
  },
  {
    id: 3,
    date: '2026-01-03',
    type: 'out',
    via: 'BRI',
    amount: '2',
    category: 'Internal',
    description: 'Pemindahan kas',
  },
  {
    id: 4,
    date: '2026-01-04',
    type: 'out',
    via: 'CASH',
    amount: '7',
    category: 'Kajian Ilmu',
    description: 'Kajian pekanan',
  },
]

describe('exact financial arithmetic', () => {
  it('keeps bigint amounts exact and includes excluded categories in account balances', () => {
    expect(exactInteger('9007199254740993')).toBe(9_007_199_254_740_993n)
    expect(balances(transactions)).toEqual({
      BRI: 9_007_199_254_740_991n,
      CASH: 9_999_999_999_999_994n,
      total: 19_007_199_254_740_985n,
    })
  })

  it('excludes configured categories from reports and groupings, not from balance', () => {
    expect(monthlyTotals(transactions, [' internal '], '2026-01')).toEqual({
      income: 10_000_000_000_000_001n,
      expense: 7n,
    })
    expect(grouped(transactions, ['INTERNAL'], 'out', '2026-01')).toEqual([
      { category: 'Kajian Ilmu', amount: 7n, percentage: 100 },
    ])
  })

  it('calculates announcement opening, period categories, and closing with exact integers', () => {
    expect(announcementTotals(transactions, ['Internal'], '2026-01-01', '2026-01-31')).toEqual({
      opening: 9_007_199_254_740_993n,
      infaq: 10_000_000_000_000_001n,
      donors: 0n,
      other: 0n,
      operational: 0n,
      study: 7n,
      facilities: 0n,
      closing: 19_007_199_254_740_985n,
    })
  })
})
