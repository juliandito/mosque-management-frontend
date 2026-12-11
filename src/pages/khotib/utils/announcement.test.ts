import { describe, expect, it } from 'vitest'
import { buildAnnouncement, type IAnnouncementForm } from './announcement'

const form = (patch: Partial<IAnnouncementForm> = {}): IAnnouncementForm => ({
  date: '2026-11-13',
  from: '2026-10-30',
  to: '2026-11-12',
  khatib: 'Ust. Gilang',
  prayer: '11:45',
  off: false,
  amounts: {
    opening: '1000000',
    infaq: '250000',
    donors: '100000',
    other: '0',
    operational: '50000',
    study: '0',
    facilities: '25000',
  },
  donorList: 'Hamba Allah\n\n  Keluarga A  ',
  goalName: 'Renovasi',
  goal: '1000000',
  raised: '250000',
  ...patch,
})

describe('maklumat Jumat', () => {
  it('builds the six-point text with exact totals', () => {
    const result = buildAnnouncement(form())
    expect(result.closing).toBe(1_275_000n)
    expect(result.donorList).toEqual(['Hamba Allah', 'Keluarga A'])
    expect(result.points).toHaveLength(6)
    expect(result.text.startsWith('DKM AL-HAKAM BPH MIGAS\nMAKLUMAT JUMAT — ')).toBe(true)
    expect(result.points[1]).toContain(
      'khotib yang dijadwalkan adalah Ust. Gilang. Waktu Dzuhur pukul 11:45 WIB.',
    )
    expect(result.points[4]).toContain('(25% dari target)')
  })

  it('switches the second point when the Friday is off', () => {
    expect(buildAnnouncement(form({ off: true, khatib: '' })).points[1]).toContain('diliburkan')
  })

  it('validates like the Astro form', () => {
    expect(() => buildAnnouncement(form({ date: '2026-11-12' }))).toThrow('harus hari Jumat')
    expect(() => buildAnnouncement(form({ khatib: '' }))).toThrow('Isi nama khotib')
    expect(() => buildAnnouncement(form({ prayer: '25:00' }))).toThrow('Waktu Dzuhur harus valid.')
    expect(() => buildAnnouncement(form({ amounts: { ...form().amounts, infaq: '-1' } }))).toThrow(
      'tidak boleh negatif',
    )
    expect(() => buildAnnouncement(form({ from: '2026-11-20' }))).toThrow('Awal periode')
  })
})
