import { describe, expect, it } from 'vitest'
import { SETTINGS_FIELDS, SETTINGS_TABS, settingsTabOf } from '@/constants/ResourceConstants'
import type { ISettings } from '@/interfaces/portal.interfaces'
import { changedSettings, SettingsFieldError } from './settings'

const current = {
  mosque_name: 'Al-Hakam',
  mosque_subtitle: null,
  address: null,
  youtube_url: null,
  hijri_offset: 0,
  last_updated: '2026-11-12',
  prayer_lat: null,
  prayer_lng: null,
} as ISettings

const reader = (overrides: Record<string, string>) => (key: string) =>
  overrides[key] ?? String(current[key as keyof ISettings] ?? '')

describe('settings tabs', () => {
  it('shows every settings field in a known tab', () => {
    const tabs = SETTINGS_TABS.map((tab) => tab.id)
    for (const field of SETTINGS_FIELDS) expect(tabs).toContain(settingsTabOf(field.key))
  })
})

describe('changedSettings', () => {
  it('returns only the changed fields', () => {
    expect(changedSettings(reader({}), current)).toEqual({})
    expect(changedSettings(reader({ address: 'Jl. Baru', prayer_lat: '-6.2' }), current)).toEqual({
      address: 'Jl. Baru',
      prayer_lat: -6.2,
    })
  })

  it.each([
    ['hijri_offset', '5', 'Koreksi Hijriyah harus -2 hingga +2 hari.'],
    ['last_updated', '2026-02-31', 'Tanggal pembaruan tidak valid.'],
    ['prayer_lat', '120', 'Lintang Salat harus berada pada rentang -90 sampai 90.'],
    ['prayer_lng', '-181', 'Bujur Salat harus berada pada rentang -180 sampai 180.'],
    ['youtube_url', 'bukan url', 'URL YouTube tidak valid.'],
    ['youtube_url', 'ftp://x.test', 'URL harus menggunakan HTTP/HTTPS tanpa kredensial.'],
  ])('names the invalid field %s (%s)', (key, value, message) => {
    let error: unknown
    try {
      changedSettings(reader({ [key]: value }), current)
    } catch (caught) {
      error = caught
    }
    expect(error).toBeInstanceOf(SettingsFieldError)
    expect(error).toMatchObject({ key, message })
  })
})
