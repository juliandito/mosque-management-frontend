// Calendar helpers shared by the sections. One copy of the validators the Astro app
// duplicated in finance.ts, khotib.ts and management.ts.
import { gregorianDate, jakartaParts } from './islamic-dates'

export const DAY_MS = 86_400_000
export const JAKARTA = 'Asia/Jakarta'

/** True for a real calendar date in YYYY-MM-DD form. */
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** Parses YYYY-MM-DD as UTC midnight or throws "Tanggal tidak valid.". */
export function utcDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`)
  if (!validDate(value) || !Number.isFinite(date.getTime())) throw new Error('Tanggal tidak valid.')
  return date
}

export function shiftDate(value: string, days: number): string {
  const date = utcDate(value)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Start of a Jakarta calendar day. */
export function dateAt(date: string): Date {
  return new Date(`${date}T00:00:00+07:00`)
}

export function adjacentDate(date: string, offset: number): string {
  return jakartaParts(new Date(dateAt(date).getTime() + offset * DAY_MS)).date
}

export function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: JAKARTA }).format(date)
}

export function dayLabel(
  date: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  },
): string {
  return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: JAKARTA }).format(dateAt(date))
}

/** Long Indonesian label used by the Friday list and the announcement. */
export function displayDate(value: string): string {
  return gregorianDate(new Date(`${value}T12:00:00Z`))
}
