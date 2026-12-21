import { describe, expect, it } from 'vitest'
import { matchesSearch, searchKey } from './search'

describe('search', () => {
  it('ignores case, accents, apostrophes and extra spaces', () => {
    expect(searchKey('  Mu’allim   Séno ')).toBe('muallim seno')
    expect(matchesSearch('Fachrurozi ibn Mu’allim', "MU'ALLIM")).toBe(true)
    expect(matchesSearch('Fachrurozi ibn Mu’allim', 'muallim')).toBe(true)
  })

  it('matches every word in any order', () => {
    expect(matchesSearch('Ustadz Cecep Nurohman', 'nur cecep')).toBe(true)
    expect(matchesSearch('Ustadz Cecep Nurohman', 'cecep yusuf')).toBe(false)
    expect(matchesSearch('Zulkifli', '')).toBe(true)
  })
})
