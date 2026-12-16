// #vs: verse of the week. Port of `renderVerse` (Astro scripts/dashboard.ts).
import { ManagementButton } from '@/components/management/ManagementButton'
import { usePortalStore } from '@/store/usePortalStore'
import { DAY_MS } from '@/utils/dates'

const WEEK_EPOCH = Date.UTC(2026, 0, 4, 17)

export function VerseCard({ date }: { date: string }) {
  const verses = usePortalStore((store) => store.state.verses)
  // Astro computed the week from the tick's `now`; weeks start at Monday 00:00 WIB, so the
  // Jakarta day is enough.
  const now = new Date(`${date}T12:00:00+07:00`).getTime()
  const week = Math.floor((now - WEEK_EPOCH) / (7 * DAY_MS))
  const verse = verses.length
    ? verses[((week % verses.length) + verses.length) % verses.length]
    : null
  return (
    <article
      id="vs"
      className="vs"
      data-management-id={verse?.id === undefined ? undefined : String(verse.id)}
    >
      <small className="verse-label">AYAT PEKAN INI</small>
      <ManagementButton
        className="button o s"
        action="edit-current-verse"
        collection="weekly_verses"
      >
        Ubah ayat
      </ManagementButton>
      <p id="dashboard-verse-arabic" className="ar" lang="ar" dir="rtl">
        {verse?.arabic ?? ''}
      </p>
      <p id="dashboard-verse-text" className="tr">
        {verse ? verse.text : 'Ayat pekanan belum tersedia.'}
      </p>
      <p id="dashboard-verse-source" className="verse-source">
        {verse?.source ?? ''}
      </p>
    </article>
  )
}
