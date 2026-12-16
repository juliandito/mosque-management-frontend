// #nxt: next Friday preacher. Port of `renderFriday` (Astro scripts/dashboard.ts).
import { usePortalStore } from '@/store/usePortalStore'
import { dateAt, dayLabel } from '@/utils/dates'
import { jakartaParts, nextFriday } from '@/utils/islamic-dates'

export function NextFriday({ date: today }: { date: string }) {
  const khotib = usePortalStore((store) => store.state.khotib)
  const date = nextFriday(new Date(`${today}T12:00:00+07:00`))
  const schedule = khotib.find((item) => item.date === date)
  const day = jakartaParts(dateAt(date)).day
  const month = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(dateAt(date))
  return (
    <div id="nxt" className="card next">
      <div className="friday-date-badge">
        <strong>{String(day)}</strong>
        <span>{month}</span>
      </div>
      <div className="friday-content">
        <p className="friday-speaker">
          {schedule?.off
            ? 'Libur — tidak ada pelaksanaan Jumat'
            : schedule?.name || 'Khatib akan diumumkan'}
        </p>
        <p className="friday-date">{dayLabel(date)}</p>
        {schedule?.notes ? <p className="friday-notes">{schedule.notes}</p> : null}
        {schedule ? (
          <span className={`friday-status${schedule.off ? ' off' : ''}`}>
            {schedule.off ? 'Jadwal nonaktif / libur' : 'Terjadwal'}
          </span>
        ) : null}
      </div>
    </div>
  )
}
