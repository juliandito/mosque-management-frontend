import { useNow } from '@/hooks/useClock'
import { usePortalStore } from '@/store/usePortalStore'
import { rupiah } from '@/utils/accounting'
import { gregorianDate, hijriDate, jakartaParts } from '@/utils/islamic-dates'
import { MosqueScene } from './MosqueScene'

function updatedLabel(lastUpdated: string): string {
  if (!lastUpdated) return 'Tanggal pembaruan belum tersedia'
  const updated = new Date(lastUpdated)
  return Number.isNaN(updated.getTime())
    ? 'Tanggal pembaruan belum tersedia'
    : `Data Diperbarui ${new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(updated)}`
}

function Clock() {
  const parts = jakartaParts(new Date(useNow()))
  return (
    <time id="dashboard-clock">
      {[parts.hour, parts.minute, parts.second]
        .map((part) => String(part).padStart(2, '0'))
        .join(':')}
    </time>
  )
}

export function HeroCard({ date, total }: { date: string; total: bigint }) {
  const hijriOffset = usePortalStore((store) => store.state.hijriOffset)
  const lastUpdated = usePortalStore((store) => store.state.lastUpdated)
  // Astro recomputed the dates with the tick's `now` when the day changed; dates only depend on the day.
  const now = new Date(`${date}T12:00:00+07:00`)
  return (
    <article className="hero">
      <div className="clock">
        <Clock />
        <small>WIB</small>
      </div>
      <div className="dates">
        <span>
          <b>Masehi</b> <span id="dashboard-gregorian">{gregorianDate(now)}</span>
        </span>
        <span>
          <b>Hijriyah</b>{' '}
          <span id="dashboard-hijri">{hijriDate(now, Number(hijriOffset) || 0)}</span>
        </span>
      </div>
      <span className="upd">
        <i></i>
        <span id="dashboard-updated">{updatedLabel(lastUpdated)}</span>
      </span>
      <MosqueScene />
      <div className="total">
        <span>Total Saldo DKM Al-Hakam BPH Migas</span>
        <strong id="dashboard-total" aria-label="Total saldo kas">
          {rupiah(total)}
        </strong>
      </div>
    </article>
  )
}
