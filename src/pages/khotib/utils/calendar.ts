/** Fridays (YYYY-MM-DD) of a month, as listed by the Khotib calendar. */
export function fridaysOf(year: number, month: number): string[] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  first.setUTCDate(1 + ((5 - first.getUTCDay() + 7) % 7))
  const dates: string[] = []
  while (first.getUTCMonth() === month - 1) {
    dates.push(first.toISOString().slice(0, 10))
    first.setUTCDate(first.getUTCDate() + 7)
  }
  return dates
}
