import { describe, expect, it } from 'vitest'
import { sortKhotibs, toRegisteredKhotib } from '@/services/khotibs.service'
import { khotibUsage, speakerSuggestions } from './khotibs'

describe('registered khotibs', () => {
  it('counts the schedules of a name, ignoring case and outer spaces', () => {
    const schedules = [
      { name: 'Tim UFA' },
      { name: ' tim ufa' },
      { name: 'Zulkifli' },
      { name: '' },
    ]
    expect(khotibUsage(schedules, 'Tim UFA')).toBe(2)
    expect(khotibUsage(schedules, 'Tim')).toBe(0)
  })

  it('reads rows strictly and sorts them by name', () => {
    expect(() => toRegisteredKhotib({ id: 1, name: ' ' })).toThrow('Data khotib tidak valid.')
    const rows = [
      { id: 1, name: 'Zulkifli' },
      { id: 2, name: 'abu Faiz' },
    ].map(toRegisteredKhotib)
    expect(sortKhotibs(rows).map((khotib) => khotib.id)).toEqual([2, 1])
  })

  it('suggests each earlier speaker and khotib once', () => {
    expect(
      speakerSuggestions(
        [{ speaker: 'Zulkifli' }, { speaker: '' }, { speaker: 'zulkifli ' }],
        [{ name: 'Zulkifli' }, { name: 'Abu Faiz' }],
      ),
    ).toEqual(['Abu Faiz', 'Zulkifli'])
  })
})
