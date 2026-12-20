// Settings dialog: diff + validation of the edited values. Port of the first half of
// `saveSettings` (Astro scripts/management.ts).
import { SETTINGS_FIELDS } from '@/constants/ResourceConstants'
import type { ICategory, ISettings, TItemId } from '@/interfaces/portal.interfaces'
import { validDate } from '@/utils/dates'

export interface ICategoryChange {
  id: TItemId
  name: string
  value: boolean
}

/** Invalid settings value; `key` is the field, so the dialog can open the tab that holds it. */
export class SettingsFieldError extends Error {
  readonly key: string

  constructor(key: string, message: string) {
    super(message)
    this.name = 'SettingsFieldError'
    this.key = key
  }
}

export function changedSettings(
  read: (key: string) => string,
  current: ISettings,
): Record<string, unknown> {
  const changed: Record<string, unknown> = {}
  for (const field of SETTINGS_FIELDS) {
    const value = read(field.key)
    const previous = current[field.key as keyof ISettings]
    if (field.key === 'hijri_offset') {
      const offset = Number(value)
      if (!Number.isInteger(offset) || offset < -2 || offset > 2)
        throw new SettingsFieldError(field.key, 'Koreksi Hijriyah harus -2 hingga +2 hari.')
      if (offset !== previous) changed[field.key] = offset
    } else if (field.key === 'last_updated') {
      if (value && !validDate(value))
        throw new SettingsFieldError(field.key, 'Tanggal pembaruan tidak valid.')
      if ((value || null) !== previous) changed[field.key] = value || null
    } else if (field.key === 'prayer_lat' || field.key === 'prayer_lng') {
      if (value) {
        const coordinate = Number(value)
        const min = field.key === 'prayer_lat' ? -90 : -180
        const max = field.key === 'prayer_lat' ? 90 : 180
        if (!Number.isFinite(coordinate) || coordinate < min || coordinate > max) {
          throw new SettingsFieldError(
            field.key,
            `${field.label} harus berada pada rentang ${min} sampai ${max}.`,
          )
        }
        if (coordinate !== previous) changed[field.key] = coordinate
      } else if (previous !== null) changed[field.key] = null
    } else if (field.key === 'youtube_url') {
      if (value) {
        let url: URL
        try {
          url = new URL(value)
        } catch {
          throw new SettingsFieldError(field.key, 'URL YouTube tidak valid.')
        }
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
          throw new SettingsFieldError(
            field.key,
            'URL harus menggunakan HTTP/HTTPS tanpa kredensial.',
          )
        }
      }
      if ((value || null) !== previous) changed[field.key] = value || null
    } else if ((value || null) !== previous) {
      changed[field.key] = value || null
    }
  }
  return changed
}

export function changedExclusions(
  checked: Map<string, boolean>,
  categories: readonly ICategory[],
): ICategoryChange[] {
  const changes = new Map<string, ICategoryChange>()
  for (const [id, value] of checked) {
    const category = categories.find((item) => String(item.id) === id)
    if (category && value !== category.is_excluded) {
      changes.set(String(category.id), { id: category.id, name: category.name, value })
    }
  }
  return [...changes.values()]
}

export function toCategory(item: Record<string, unknown>): ICategory {
  if ((typeof item.id !== 'string' && typeof item.id !== 'number') || !String(item.id).trim()) {
    throw new Error('ID item tidak valid.')
  }
  return {
    id: item.id,
    name: String(item.name ?? ''),
    type: item.type as ICategory['type'],
    is_excluded: item.is_excluded === true,
    sort: typeof item.sort === 'number' ? item.sort : null,
  }
}
