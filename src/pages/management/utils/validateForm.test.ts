import { describe, expect, it } from 'vitest'
import { resourceFor, type IResource } from '@/constants/ResourceConstants'
import type { ICategory } from '@/interfaces/portal.interfaces'
import { validateForm } from './validateForm'

const categories: ICategory[] = [
  { id: 1, name: 'Infaq Jumat', type: 'in', is_excluded: false, sort: 1 },
  { id: 2, name: 'Listrik', type: 'out', is_excluded: false, sort: 2 },
  { id: 3, name: 'Mutasi', type: 'both', is_excluded: true, sort: 3 },
]

function resource(collection: string): IResource {
  const value = resourceFor(collection)
  if (!value) throw new Error(collection)
  return value
}

function run(
  collection: string,
  values: Record<string, string>,
  editing: Record<string, unknown> | null = null,
) {
  return validateForm(resource(collection), (key) => (values[key] ?? '').trim(), {
    transactionCategories: categories,
    editing,
  })
}

const transaction = {
  date: '2026-11-13',
  type: 'in',
  via: 'BRI',
  category: 'Infaq Jumat',
  description: 'Kotak Jumat',
  amount: '1.500.000',
  status: 'draft',
}

describe('validateForm', () => {
  it('builds a transaction payload with a plain amount string', () => {
    expect(run('transactions', transaction)).toEqual({ ...transaction, amount: '1500000' })
  })

  it('rejects malformed amounts and dates', () => {
    expect(() => run('transactions', { ...transaction, amount: '1.50' })).toThrow(
      'Nominal harus berupa Rupiah bulat positif.',
    )
    expect(() => run('transactions', { ...transaction, amount: '99999999999999999999' })).toThrow(
      'Nominal melampaui batas yang didukung.',
    )
    expect(() => run('transactions', { ...transaction, date: '2026-02-30' })).toThrow(
      'Tanggal harus berupa tanggal kalender YYYY-MM-DD yang valid.',
    )
  })

  it('checks the category against the transaction type', () => {
    expect(() => run('transactions', { ...transaction, category: 'Listrik' })).toThrow(
      'Kategori "Listrik" adalah kategori pengeluaran (UANG KELUAR), tetapi nominal diisi di UANG MASUK.',
    )
    expect(run('transactions', { ...transaction, category: 'Mutasi' }).category).toBe('Mutasi')
    expect(() => run('transactions', { ...transaction, category: 'Lama' })).toThrow(
      'Kategori "Lama" tidak terdaftar. Kategori pemasukan (UANG MASUK) yang tersedia: Infaq Jumat, Mutasi.',
    )
  })

  it('keeps a historical category when editing with the same type', () => {
    const editing = { id: 9, category: 'Lama', type: 'in', status: 'published' }
    expect(run('transactions', { ...transaction, category: 'Lama' }, editing).category).toBe('Lama')
  })

  it('reports the first missing required field by label', () => {
    expect(() => run('transactions', { ...transaction, description: '' })).toThrow(
      'Keterangan wajib diisi.',
    )
  })

  it('converts category flags and optional sort', () => {
    expect(run('categories', { name: 'Air', type: 'out', is_excluded: 'true', sort: '' })).toEqual({
      name: 'Air',
      type: 'out',
      is_excluded: true,
      sort: null,
    })
    expect(() =>
      run('categories', { name: 'Air', type: 'out', is_excluded: 'false', sort: '1.5' }),
    ).toThrow('Urutan harus berupa bilangan bulat.')
  })

  it('stores empty kajian text as null', () => {
    expect(
      run('kajian_schedules', { date: '2026-11-20', time_label: '', speaker: 'Ust. B', topic: '' }),
    ).toEqual({
      date: '2026-11-20',
      time_label: null,
      speaker: 'Ust. B',
      topic: null,
      sort: null,
    })
  })

  it('splits khotib dates and only accepts Fridays', () => {
    expect(
      run('khotib_schedules', { date: '2026-11-20', khotib_name: 'Ust. A', notes: '' }),
    ).toEqual({
      date: '2026-11-20',
      year: 2026,
      month: 11,
      day: 20,
      khotib_name: 'Ust. A',
      notes: null,
    })
    expect(() => run('khotib_schedules', { date: '2026-11-19', khotib_name: '' })).toThrow(
      'Tanggal jadwal khotib harus hari Jumat.',
    )
  })

  it('trims and requires a khotib name of at most 255 characters', () => {
    expect(run('khotibs', { name: '  Ust. A ' })).toEqual({ name: 'Ust. A' })
    expect(() => run('khotibs', { name: '  ' })).toThrow('Nama khotib wajib diisi.')
    expect(() => run('khotibs', { name: 'a'.repeat(256) })).toThrow('melebihi 255 karakter')
  })

  it('requires verse text and accepts an empty week order', () => {
    expect(
      run('weekly_verses', { arabic: 'ا', translation: 'T', reference: 'QS 1:1', week_order: '' }),
    ).toEqual({
      arabic: 'ا',
      translation: 'T',
      reference: 'QS 1:1',
      week_order: null,
    })
  })
})
