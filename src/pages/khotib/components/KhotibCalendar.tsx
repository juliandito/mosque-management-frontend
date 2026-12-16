// Year select, month tabs and the Friday list. Port of `render` in Astro scripts/khotib.ts.
import { ManagementButton } from '@/components/management/ManagementButton'
import type { IKhotib } from '@/interfaces/portal.interfaces'
import { displayDate } from '@/utils/dates'
import { jakartaParts, nextFriday } from '@/utils/islamic-dates'
import { fridaysOf } from '../utils/calendar'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export function MonthTabs({
  month,
  onSelect,
}: {
  month: number
  onSelect: (month: number) => void
}) {
  return (
    <div id="tabs" className="kh-tabs" aria-label="Pilih bulan">
      {MONTHS.map((label, index) => (
        <button
          key={label}
          type="button"
          className="btn o s"
          data-month={index + 1}
          aria-pressed={String(index + 1 === month) as 'true' | 'false'}
          onClick={() => onSelect(index + 1)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function FridayList({
  year,
  month,
  khotib,
}: {
  year: number
  month: number
  khotib: IKhotib[]
}) {
  const today = jakartaParts().date
  const nearest = nextFriday()
  return (
    <div id="kl" className="kh-list" aria-live="polite">
      {fridaysOf(year, month).map((date) => {
        const record = khotib.find((item) => item.date.slice(0, 10) === date)
        const classes = [date < today && 'past', date === nearest && 'nx', record?.off && 'off']
          .filter(Boolean)
          .join(' ')
        return (
          <article key={date} className={classes || undefined}>
            <h3>{displayDate(date)}</h3>
            {date === nearest ? <span className="badge">Jumat terdekat</span> : null}
            <p>
              {record?.off
                ? 'Libur — tidak ada pelaksanaan Jumat'
                : record?.name || 'Khotib belum dijadwalkan'}
            </p>
            {record?.notes ? <p className="muted">{record.notes}</p> : null}
            <ManagementButton
              className="button o s"
              action="edit-khotib-date"
              collection="khotib_schedules"
              date={date}
            >
              Ubah
            </ManagementButton>
          </article>
        )
      })}
    </div>
  )
}
