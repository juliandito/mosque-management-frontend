import { describe, expect, it } from 'vitest'
import { adjacentDate, displayDate, shiftDate, utcDate, validDate } from './dates'

describe('date helpers', () => {
  it('accepts only real calendar dates', () => {
    expect(validDate('2028-02-29')).toBe(true)
    expect(validDate('2026-02-29')).toBe(false)
    expect(validDate('2026-1-01')).toBe(false)
    expect(() => utcDate('2026-13-01')).toThrow('Tanggal tidak valid.')
  })

  it('shifts across month boundaries', () => {
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(adjacentDate('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('labels a date in Indonesian', () => {
    expect(displayDate('2026-11-13')).toBe('Jumat, 13 November 2026')
  })
})
