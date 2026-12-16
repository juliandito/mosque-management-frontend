import { describe, expect, it } from 'vitest'
import { gregorianDate, hijriDate, jakartaParts, nextFriday, prayerTimes } from './islamic-dates'

describe('Jakarta calendar helpers', () => {
  it('reads Jakarta date parts regardless of the visitor time zone', () => {
    // 2026-11-12T20:30Z is already Friday 13 November in Jakarta (UTC+7).
    expect(jakartaParts(new Date('2026-11-12T20:30:00Z'))).toMatchObject({
      date: '2026-11-13',
      hour: 3,
      minute: 30,
    })
  })

  it('returns the next Friday including today', () => {
    expect(nextFriday(new Date('2026-11-13T03:00:00Z'))).toBe('2026-11-13')
    expect(nextFriday(new Date('2026-11-14T03:00:00Z'))).toBe('2026-11-20')
  })

  it('formats Gregorian and Hijri dates in Indonesian', () => {
    const date = new Date('2026-11-13T03:00:00Z')
    expect(gregorianDate(date)).toBe('Jumat, 13 November 2026')
    expect(hijriDate(date)).toMatch(/^\d{1,2} [A-Za-z]+ \d{4} H$/)
    expect(hijriDate(date, 1)).not.toBe(hijriDate(date))
    expect(() => hijriDate(date, 31)).toThrow(RangeError)
  })

  it('calculates six ordered prayer events with HH:MM labels', () => {
    const times = prayerTimes('2026-11-13')
    expect(times.map((item) => item.name)).toEqual([
      'Subuh',
      'Terbit',
      'Dzuhur',
      'Ashar',
      'Maghrib',
      'Isya',
    ])
    times.forEach((item) => expect(item.time).toMatch(/^\d{2}:\d{2}$/))
    const minutes = times.map((item) => item.minutes)
    expect([...minutes].sort((a, b) => a - b)).toEqual(minutes)
    expect(() => prayerTimes('2026-02-30')).toThrow(RangeError)
  })
})
