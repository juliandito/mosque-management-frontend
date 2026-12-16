// Loads everything the public portal renders and normalizes it into IPortalState.
// Port of mosque-management-client/src/lib/api.ts `normalize`/`loadState`; the strictness rules
// are deliberate: money collections fail loudly (dropping a row would falsify totals), kajian
// is lenient (one incomplete schedule must not blank the portal).
import fallback from '@/data/fallback-state.json'
import type {
  ICategory,
  IKajian,
  IKhotib,
  IPortalState,
  ITransaction,
  IVerse,
  TDataSource,
  TItemId,
} from '@/interfaces/portal.interfaces'
import { apiBaseUrl, record } from './api'
import { listAllItems, rows } from './items.service'
import { parseDate, parseSettings, readSettings } from './settings.service'

const bigIntMax = 9_223_372_036_854_775_807n

export const emptyPortalState: IPortalState = {
  transactions: [],
  categories: [],
  incomeCategoryNames: [],
  expenseCategoryNames: [],
  excludedCategoryNames: [],
  kajian: [],
  khotib: [],
  verses: [],
  settings: null,
  hijriOffset: 0,
  lastUpdated: '',
}

function text(value: unknown, otherwise = ''): string {
  return typeof value === 'string' ? value.trim() : otherwise
}

function number(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function id(value: unknown): TItemId | null {
  return typeof value === 'string' && value.trim()
    ? value
    : typeof value === 'number' && Number.isSafeInteger(value)
      ? value
      : null
}

export function normalize(
  transactions: unknown,
  categories: unknown,
  kajian: unknown,
  khotib: unknown,
  verses: unknown,
  settings: unknown,
): IPortalState {
  const categoryRows: ICategory[] = rows(categories).map((row) => {
    const rowId = id(row.id)
    const name = text(row.name)
    const type = text(row.type)
    const sort = row.sort === null || row.sort === undefined ? null : number(row.sort)
    if (
      rowId === null ||
      !name ||
      !['in', 'out', 'both'].includes(type) ||
      typeof row.is_excluded !== 'boolean' ||
      (sort !== null && !Number.isInteger(sort))
    ) {
      throw new Error('Data kategori tidak valid.')
    }
    return { id: rowId, name, type: type as ICategory['type'], is_excluded: row.is_excluded, sort }
  })
  const tx: ITransaction[] = rows(transactions)
    .map((row) => {
      const rowId = id(row.id)
      const day = parseDate(row.date)
      const amount = typeof row.amount === 'string' ? row.amount : String(row.amount ?? '')
      const typeValue = text(row.type).toLowerCase()
      const viaValue = text(row.via).toUpperCase()
      const categoryName = text(row.category)
      if (
        rowId === null ||
        !day ||
        !/^\d+$/.test(amount) ||
        BigInt(amount) > bigIntMax ||
        (typeValue !== 'in' && typeValue !== 'out') ||
        (viaValue !== 'BRI' && viaValue !== 'CASH') ||
        !categoryName
      ) {
        throw new Error('Data transaksi tidak valid.')
      }
      const status =
        row.status === 'draft'
          ? ('draft' as const)
          : row.status === 'published'
            ? ('published' as const)
            : undefined
      return {
        id: rowId,
        date: day,
        type: typeValue as ITransaction['type'],
        via: viaValue as ITransaction['via'],
        amount,
        category: categoryName,
        description: text(row.description),
        ...(status ? { status } : {}),
      }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)))
  const kajianRows: IKajian[] = rows(kajian)
    .flatMap((row) => {
      const rowId = id(row.id)
      const sort = row.sort === null || row.sort === undefined ? null : number(row.sort)
      // Unreadable rows (no id, unusable sort) are skipped; a missing or impossible date is kept as
      // `date: null` so managers can complete it in place.
      if (rowId === null || (sort !== null && !Number.isInteger(sort))) return []
      return [
        {
          id: rowId,
          date: parseDate(row.date),
          time: text(row.time_label),
          speaker: text(row.speaker),
          theme: text(row.topic),
          sort,
        },
      ]
    })
    .sort(
      (a, b) =>
        Number(a.date === null) - Number(b.date === null) ||
        (a.date ?? '').localeCompare(b.date ?? '') ||
        (a.sort ?? Number.MAX_SAFE_INTEGER) - (b.sort ?? Number.MAX_SAFE_INTEGER) ||
        String(a.id).localeCompare(String(b.id), 'en', { numeric: true }),
    )
  const khotibRows: IKhotib[] = rows(khotib)
    .map((row) => {
      const rowId = id(row.id)
      const day = parseDate(row.date)
      if (rowId === null || !day) throw new Error('Data jadwal khotib tidak valid.')
      return {
        id: rowId,
        date: day,
        name: text(row.khotib_name),
        notes: text(row.notes),
        off: false,
      }
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        String(a.id).localeCompare(String(b.id), 'en', { numeric: true }),
    )
  const verseRows: IVerse[] = rows(verses)
    .map((row) => {
      const rowId = id(row.id)
      const arabic = text(row.arabic)
      const translation = text(row.translation)
      const reference = text(row.reference)
      const weekOrder =
        row.week_order === null || row.week_order === undefined ? null : number(row.week_order)
      if (
        rowId === null ||
        !arabic ||
        !translation ||
        !reference ||
        (weekOrder !== null && !Number.isInteger(weekOrder))
      ) {
        throw new Error('Data ayat pekanan tidak valid.')
      }
      return { id: rowId, arabic, text: translation, source: reference, weekOrder }
    })
    .sort(
      (a, b) =>
        (a.weekOrder ?? Number.MAX_SAFE_INTEGER) - (b.weekOrder ?? Number.MAX_SAFE_INTEGER) ||
        String(a.id).localeCompare(String(b.id), 'en', { numeric: true }),
    )
  const settingRow = record(settings)
  if (!settingRow) throw new Error('Data pengaturan tidak valid.')
  const parsedSettings = parseSettings(settingRow)
  const offset = parsedSettings.hijri_offset
  if (offset !== null && (!Number.isInteger(offset) || offset < -2 || offset > 2)) {
    throw new Error('Koreksi Hijriyah di luar batas yang didukung.')
  }
  const categoryNames = (type: 'in' | 'out') =>
    categoryRows
      .filter((category) => category.type === type || category.type === 'both')
      .map((category) => category.name)
  return {
    transactions: tx,
    categories: categoryRows,
    incomeCategoryNames: [...new Set(categoryNames('in'))],
    expenseCategoryNames: [...new Set(categoryNames('out'))],
    excludedCategoryNames: categoryRows
      .filter((category) => category.is_excluded)
      .map((category) => category.name),
    kajian: kajianRows,
    khotib: khotibRows,
    verses: verseRows,
    settings: parsedSettings,
    hijriOffset: offset ?? 0,
    lastUpdated: parsedSettings.last_updated ?? '',
  }
}

/** The labelled demo dataset used when no API URL is configured. */
export function fallbackPortalState(): IPortalState {
  const data = structuredClone(fallback)
  return {
    transactions: data.tx.map((item) => ({ ...item, amount: String(item.amount) }) as ITransaction),
    categories: [],
    incomeCategoryNames: data.cin,
    expenseCategoryNames: data.cout,
    excludedCategoryNames: data.ex,
    kajian: data.kjl as IKajian[],
    khotib: data.kh as IKhotib[],
    verses: data.verses.map((verse, index) => ({ ...verse, weekOrder: index })),
    settings: null,
    hijriOffset: data.hoff,
    lastUpdated: data.upd,
  }
}

/**
 * Loads the portal. `authenticated` sends the admin token, so the backend includes draft
 * transactions (migration doc §1.2.8).
 */
export async function loadPortalState(
  options: { authenticated?: boolean } = {},
): Promise<{ state: IPortalState; source: TDataSource }> {
  if (!apiBaseUrl()) return { state: fallbackPortalState(), source: 'fallback' }
  const authenticated = options.authenticated ?? false
  const [transactions, categories, kajian, khotib, verses, settings] = await Promise.all([
    listAllItems('transactions', { sort: '-date,-id', authenticated }),
    listAllItems('categories', { sort: 'sort,id', authenticated }),
    listAllItems('kajian_schedules', { sort: 'date,sort,id', authenticated }),
    listAllItems('khotib_schedules', { sort: 'date,id', authenticated }),
    listAllItems('weekly_verses', { sort: 'week_order,id', authenticated }),
    readSettings(authenticated),
  ])
  return {
    state: normalize(transactions, categories, kajian, khotib, verses, settings),
    source: 'api',
  }
}

/** Drafts are visible to admin in the transaction table only; every figure uses this. */
export function publishedTransactions(transactions: readonly ITransaction[]): ITransaction[] {
  return transactions.filter((item) => item.status !== 'draft')
}
