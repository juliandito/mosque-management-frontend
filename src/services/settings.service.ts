// `app_settings` singleton (E13–E14).
import { ApiConstants } from '@/constants/ApiConstants'
import { SETTINGS_EDITABLE_FIELDS } from '@/constants/CollectionConstants'
import type { ISettings } from '@/interfaces/portal.interfaces'
import { record } from './api'
import { cleanPayload } from './items.service'
import { apiRequest, isSignedIn } from './session'

function number(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** A YYYY-MM-DD calendar date (time part ignored), or null. */
export function parseDate(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(raw)) return null
  const day = raw.slice(0, 10)
  const parsed = new Date(`${day}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day ? day : null
}

export function parseSettings(row: Record<string, unknown>): ISettings {
  const asNullableText = (value: unknown) => (typeof value === 'string' ? value : null)
  return {
    mosque_name: asNullableText(row.mosque_name),
    mosque_subtitle: asNullableText(row.mosque_subtitle),
    address: asNullableText(row.address),
    youtube_url: asNullableText(row.youtube_url),
    hijri_offset: number(row.hijri_offset),
    last_updated: parseDate(row.last_updated),
    prayer_lat: number(row.prayer_lat),
    prayer_lng: number(row.prayer_lng),
  }
}

export async function readSettings(authenticated = false): Promise<ISettings> {
  const data = record(await apiRequest(ApiConstants.APP_SETTINGS, {}, authenticated))
  if (!data) throw new Error('Respons pengaturan tidak valid.')
  return parseSettings(data)
}

export async function updateSettings(data: Record<string, unknown>): Promise<unknown> {
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
  return apiRequest(
    ApiConstants.APP_SETTINGS,
    { method: 'PATCH', body: JSON.stringify(cleanPayload(SETTINGS_EDITABLE_FIELDS, data)) },
    true,
  )
}
