import type {
  ITransaction as Transaction,
  TTransactionType as TransactionType,
} from '@/interfaces/portal.interfaces'

const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function exactInteger(value: bigint | number | string): bigint {
  if (typeof value === 'bigint') return value
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new RangeError('Nominal tidak aman untuk perhitungan.')
    return BigInt(value)
  }
  if (!/^-?\d+$/.test(value)) throw new RangeError('Nominal harus berupa bilangan Rupiah bulat.')
  return BigInt(value)
}

export function rupiah(amount: bigint | number | string): string {
  return currency.format(exactInteger(amount))
}

function valid(tx: Transaction): boolean {
  try {
    return (
      exactInteger(tx.amount) >= 0n &&
      (tx.type === 'in' || tx.type === 'out') &&
      (tx.via === 'BRI' || tx.via === 'CASH') &&
      validDate(tx.date)
    )
  } catch {
    return false
  }
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function validateMonth(month: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new RangeError('Bulan harus berformat YYYY-MM.')
  }
}

const key = (value: string): string => value.trim().toLocaleLowerCase('id-ID')
const signed = (tx: Transaction): bigint => {
  const amount = exactInteger(tx.amount)
  return tx.type === 'in' ? amount : -amount
}

export function balances(tx: Transaction[]): { BRI: bigint; CASH: bigint; total: bigint } {
  const result = { BRI: 0n, CASH: 0n, total: 0n }
  for (const item of tx) {
    if (valid(item)) result[item.via] += signed(item)
  }
  result.total = result.BRI + result.CASH
  return result
}

export function monthlyTotals(
  tx: Transaction[],
  ex: string[],
  month: string,
): { income: bigint; expense: bigint } {
  validateMonth(month)
  const excluded = new Set(ex.map(key))
  const result = { income: 0n, expense: 0n }
  for (const item of tx) {
    if (!valid(item) || !item.date.startsWith(`${month}-`) || excluded.has(key(item.category)))
      continue
    result[item.type === 'in' ? 'income' : 'expense'] += exactInteger(item.amount)
  }
  return result
}

export function grouped(
  tx: Transaction[],
  ex: string[],
  type: TransactionType,
  month?: string,
): { category: string; amount: bigint; percentage: number }[] {
  if (month !== undefined) validateMonth(month)
  const excluded = new Set(ex.map(key))
  const groups = new Map<string, { category: string; amount: bigint }>()
  for (const item of tx) {
    if (
      !valid(item) ||
      item.type !== type ||
      excluded.has(key(item.category)) ||
      (month !== undefined && !item.date.startsWith(`${month}-`))
    )
      continue
    const category = item.category.trim() || 'Lain-lain'
    const normalized = key(category)
    const group = groups.get(normalized) ?? { category, amount: 0n }
    group.amount += exactInteger(item.amount)
    groups.set(normalized, group)
  }
  const total = [...groups.values()].reduce((sum, item) => sum + item.amount, 0n)
  return [...groups.values()]
    .map((item) => ({
      ...item,
      percentage: total > 0n ? Number((item.amount * 1_000_000n) / total) / 10_000 : 0,
    }))
    .sort((a, b) =>
      a.amount > b.amount
        ? -1
        : a.amount < b.amount
          ? 1
          : a.category.localeCompare(b.category, 'id-ID'),
    )
}

export function announcementTotals(
  tx: Transaction[],
  ex: string[],
  from: string,
  to: string,
): {
  opening: bigint
  infaq: bigint
  donors: bigint
  other: bigint
  operational: bigint
  study: bigint
  facilities: bigint
  closing: bigint
} {
  if (!validDate(from) || !validDate(to) || from > to) {
    throw new RangeError('Rentang tanggal tidak valid.')
  }
  const result = {
    opening: 0n,
    infaq: 0n,
    donors: 0n,
    other: 0n,
    operational: 0n,
    study: 0n,
    facilities: 0n,
    closing: 0n,
  }
  const excluded = new Set(ex.map(key))
  for (const item of tx) {
    if (!valid(item) || item.date > to) continue
    result.closing += signed(item)
    if (item.date < from) {
      result.opening += signed(item)
      continue
    }
    const category = key(item.category)
    if (excluded.has(category)) continue
    const amount = exactInteger(item.amount)
    if (item.type === 'in') {
      if (/kotak infaq|infaq jumat/i.test(`${category} ${item.description}`)) result.infaq += amount
      else if (category === 'donatur tetap') result.donors += amount
      else result.other += amount
    } else {
      if (category === 'kajian ilmu') result.study += amount
      else if (category === 'sarana prasarana') result.facilities += amount
      else result.operational += amount
    }
  }
  return result
}
