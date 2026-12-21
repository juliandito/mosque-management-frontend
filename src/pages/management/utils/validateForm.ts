// Port of `validateForm` (Astro scripts/management.ts): turns the editor's raw inputs into
// a Go payload, with the same rules and messages. `read(key)` returns the trimmed value.
import type { IResource } from '@/constants/ResourceConstants'
import type { ICategory } from '@/interfaces/portal.interfaces'
import { validDate } from '@/utils/dates'

const bigIntMax = 9_223_372_036_854_775_807n

export interface IValidationContext {
  /** Categories loaded for the transaction editor. */
  transactionCategories: readonly ICategory[]
  /** The row being edited, or null on create. */
  editing: Record<string, unknown> | null
}

function dateParts(value: string): { year: number; month: number; day: number } {
  if (!validDate(value)) throw new Error('Tanggal harus berupa tanggal kalender yang valid.')
  const [year, month, day] = value.split('-').map(Number)
  return { year, month, day }
}

export function validateForm(
  resource: IResource,
  read: (key: string) => string,
  context: IValidationContext,
): Record<string, unknown> {
  const { transactionCategories, editing } = context
  const payload: Record<string, unknown> = {}
  for (const field of resource.fields) {
    const value = read(field.key)
    if (field.required && !value) throw new Error(`${field.label} wajib diisi.`)
    if (field.maxLength && value.length > field.maxLength) {
      throw new Error(`${field.label} melebihi ${field.maxLength} karakter.`)
    }
    if (resource.collection === 'transactions') {
      if (field.key === 'date') {
        if (!validDate(value))
          throw new Error('Tanggal harus berupa tanggal kalender YYYY-MM-DD yang valid.')
        payload.date = value
      } else if (field.key === 'type') {
        if (value !== 'in' && value !== 'out') throw new Error('Jenis transaksi tidak valid.')
        payload.type = value
      } else if (field.key === 'via') {
        if (value !== 'BRI' && value !== 'CASH') throw new Error('Via transaksi tidak valid.')
        payload.via = value
      } else if (field.key === 'category') {
        const category = transactionCategories.find((item) => item.name === value)
        const type = read('type')
        const historical = editing?.category === value && editing?.type === type
        const kind = (t: string) =>
          t === 'in' ? 'pemasukan (UANG MASUK)' : 'pengeluaran (UANG KELUAR)'
        if (!value) throw new Error('Kategori wajib diisi.')
        if (!category && !historical) {
          const allowed = transactionCategories
            .filter((item) => item.type === type || item.type === 'both')
            .map((item) => item.name)
          throw new Error(
            `Kategori "${value}" tidak terdaftar. Kategori ${kind(type)} yang tersedia: ${allowed.join(', ') || '—'}.`,
          )
        }
        if (category && category.type !== 'both' && category.type !== type && !historical) {
          throw new Error(
            `Kategori "${value}" adalah kategori ${kind(category.type)}, tetapi nominal diisi di ${type === 'in' ? 'UANG MASUK' : 'UANG KELUAR'}.`,
          )
        }
        payload.category = value
      } else if (field.key === 'amount') {
        if (!/^(?:[1-9]\d*|[1-9]\d{0,2}(?:\.\d{3})+)$/.test(value)) {
          throw new Error('Nominal harus berupa Rupiah bulat positif.')
        }
        const amount = BigInt(value.replace(/\./g, ''))
        if (amount > bigIntMax) throw new Error('Nominal melampaui batas yang didukung.')
        payload.amount = amount.toString()
      } else if (field.key === 'status') {
        if (value !== 'published' && value !== 'draft')
          throw new Error('Status publikasi tidak valid.')
        payload.status = value
      } else if (field.key === 'description') {
        if (!value) throw new Error('Keterangan wajib diisi.')
        payload.description = value
      }
      continue
    }
    if (resource.collection === 'categories') {
      if (field.key === 'name') {
        if (!value) throw new Error('Nama kategori wajib diisi.')
        payload.name = value
      } else if (field.key === 'type') {
        if (!['in', 'out', 'both'].includes(value)) throw new Error('Jenis kategori tidak valid.')
        payload.type = value
      } else if (field.key === 'is_excluded') {
        if (value !== 'true' && value !== 'false')
          throw new Error('Pilihan pengecualian tidak valid.')
        payload.is_excluded = value === 'true'
      } else if (field.key === 'sort') {
        if (value) {
          const sort = Number(value)
          if (!Number.isInteger(sort)) throw new Error('Urutan harus berupa bilangan bulat.')
          payload.sort = sort
        } else payload.sort = null
      }
      continue
    }
    if (resource.collection === 'kajian_schedules') {
      if (field.key === 'date') {
        if (!validDate(value)) {
          throw new Error('Tanggal kajian harus berupa tanggal kalender YYYY-MM-DD yang valid.')
        }
        payload.date = value
      } else if (field.key === 'sort') {
        if (value) {
          const sort = Number(value)
          if (!Number.isInteger(sort)) throw new Error('Urutan harus berupa bilangan bulat.')
          payload.sort = sort
        } else payload.sort = null
      } else if (field.key === 'time_label') {
        payload.time_label = value || null
      } else payload[field.key] = value || null
      continue
    }
    if (resource.collection === 'khotib_schedules') {
      if (field.key === 'date') {
        const parts = dateParts(value)
        const dayOfWeek = new Date(`${value}T00:00:00Z`).getUTCDay()
        if (dayOfWeek !== 5) throw new Error('Tanggal jadwal khotib harus hari Jumat.')
        Object.assign(payload, { date: value, ...parts })
      } else if (field.key === 'khotib_name') payload.khotib_name = value || null
      else if (field.key === 'notes') payload.notes = value || null
      continue
    }
    if (resource.collection === 'khotibs') {
      payload[field.key] = value
      continue
    }
    if (resource.collection === 'weekly_verses') {
      if (field.key === 'week_order') {
        if (value) {
          const order = Number(value)
          if (!Number.isInteger(order)) throw new Error('Urutan pekan harus berupa bilangan bulat.')
          payload.week_order = order
        } else payload.week_order = null
      } else {
        if (field.required && !value) throw new Error(`${field.label} wajib diisi.`)
        payload[field.key] = value
      }
    }
  }
  if (resource.collection === 'transactions' && editing?.status && !('status' in payload)) {
    payload.status = editing.status
  }
  return payload
}

/** Trimmed value of a named control (Astro `readInput`). */
export function readInput(form: HTMLFormElement, key: string): string {
  const field = form.elements.namedItem(key)
  return field instanceof HTMLInputElement ||
    field instanceof HTMLSelectElement ||
    field instanceof HTMLTextAreaElement
    ? field.value.trim()
    : ''
}
