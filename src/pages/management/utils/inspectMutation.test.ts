import { describe, expect, it } from 'vitest'
import { COLLECTIONS } from '@/constants/CollectionConstants'
import { RESOURCES } from '@/constants/ResourceConstants'
import { reconcileFilter, sameValue } from './inspectMutation'

describe('reconcileFilter', () => {
  it('only uses Go filterable fields for every resource', () => {
    for (const resource of RESOURCES) {
      const filterable: readonly string[] = COLLECTIONS[resource.collection].filterable
      for (const field of resource.reconcileFilter) expect(filterable).toContain(field)
    }
  })

  it.each([
    [
      'transactions',
      {
        date: '2026-11-13',
        type: 'in',
        via: 'BRI',
        category: 'Infaq Jumat',
        description: 'Kotak Jumat',
        amount: '1500000',
        status: 'draft',
      },
      {
        date: { _eq: '2026-11-13' },
        type: { _eq: 'in' },
        via: { _eq: 'BRI' },
        category: { _eq: 'Infaq Jumat' },
        status: { _eq: 'draft' },
        amount: { _eq: '1500000' },
      },
    ],
    [
      'categories',
      { name: 'Listrik', type: 'out', is_excluded: false, sort: null },
      { name: { _eq: 'Listrik' }, type: { _eq: 'out' }, is_excluded: { _eq: false } },
    ],
    [
      'kajian_schedules',
      { date: '2026-11-20', time_label: 'Ba’da Zuhur', speaker: null, topic: 'Fiqih', sort: 1 },
      { date: { _eq: '2026-11-20' }, topic: { _eq: 'Fiqih' } },
    ],
    [
      'khotib_schedules',
      { date: '2026-11-20', year: 2026, month: 11, day: 20, khotib_name: 'Ust. A', notes: null },
      { date: { _eq: '2026-11-20' }, khotib_name: { _eq: 'Ust. A' } },
    ],
    ['khotibs', { name: 'Ust. A' }, { name: { _eq: 'Ust. A' } }],
    [
      'weekly_verses',
      { arabic: 'ا', translation: 'T', reference: 'QS 1:1', week_order: null },
      { reference: { _eq: 'QS 1:1' } },
    ],
  ] as const)('%s create lookup', (collection, payload, expected) => {
    expect(reconcileFilter(collection, payload)).toEqual(expected)
  })
})

describe('sameValue', () => {
  it('treats empty text as a stored null and compares the rest as strings', () => {
    expect(sameValue(null, '')).toBe(true)
    expect(sameValue(undefined, null)).toBe(true)
    expect(sameValue(0, null)).toBe(false)
    expect(sameValue(1500000, '1500000')).toBe(true)
    expect(sameValue(false, false)).toBe(true)
    expect(sameValue('a', 'b')).toBe(false)
  })
})
