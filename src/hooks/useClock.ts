import { useEffect } from 'react'
import { retainClock, selectJakartaDate, useClockStore } from '@/store/useClockStore'

/** Current time, re-rendering every second. */
export function useNow(): number {
  useEffect(retainClock, [])
  return useClockStore((state) => state.now)
}

/** Jakarta calendar date (YYYY-MM-DD), re-rendering only when the day changes. */
export function useJakartaDate(): string {
  useEffect(retainClock, [])
  return useClockStore(selectJakartaDate)
}
