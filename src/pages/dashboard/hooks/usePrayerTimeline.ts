// Port of `renderPrayers` + the countdown part of `tick` (Astro scripts/dashboard.ts).
import { useMemo } from 'react'
import { adjacentDate, dateAt } from '@/utils/dates'
import { prayerTimes } from '@/utils/islamic-dates'

export type TPrayer = ReturnType<typeof prayerTimes>[number]

interface ITimedPrayer {
  prayer: TPrayer
  index: number
  at: number
  date: string
}

export function usePrayerTimeline(date: string) {
  return useMemo(() => {
    const today = prayerTimes(date)
    const timeline: ITimedPrayer[] = [-1, 0, 1]
      .flatMap((offset) => {
        const scheduledDate = adjacentDate(date, offset)
        return prayerTimes(scheduledDate).map((prayer, index) => ({
          prayer,
          index,
          date: scheduledDate,
          at: dateAt(scheduledDate).getTime() + prayer.minutes * 60_000,
        }))
      })
      .sort((a, b) => a.at - b.at)
    return { today, timeline }
  }, [date])
}

export function nextPrayer(timeline: ITimedPrayer[], now: number) {
  const position = timeline.findIndex((event) => event.at > now)
  if (position < 0) return null
  const next = timeline[position]
  const previous = timeline[position - 1]
  const seconds = Math.max(0, Math.ceil((next.at - now) / 1000))
  const progress = previous
    ? Math.max(0, Math.min(1, (now - previous.at) / (next.at - previous.at)))
    : 0
  return { next, seconds, progress }
}
