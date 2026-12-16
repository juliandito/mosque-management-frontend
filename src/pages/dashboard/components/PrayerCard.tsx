// #sh: next prayer, countdown ring and today's slots. Port of the prayer part of `tick`.
import { useNow } from '@/hooks/useClock'
import { nextPrayer, usePrayerTimeline } from '../hooks/usePrayerTimeline'

const pad = (value: number) => String(value).padStart(2, '0')

export function PrayerCard({ date }: { date: string }) {
  const now = useNow()
  const { today, timeline } = usePrayerTimeline(date)
  const current = nextPrayer(timeline, now)
  const next = current?.next
  const seconds = current?.seconds ?? 0
  return (
    <article
      id="sh"
      className="sh"
      data-p={next ? String(next.index) : '0'}
      aria-label="Jadwal salat Jakarta"
    >
      <div className="sh-top">
        <div className="ring">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle className="rb" cx="40" cy="40" r="34" />
            <circle
              id="dashboard-prayer-ring"
              className="rf"
              cx="40"
              cy="40"
              r="34"
              strokeDasharray="213.6"
              strokeDashoffset={current ? String(213.6 * (1 - current.progress)) : '213.6'}
            />
          </svg>
          <span id="dashboard-prayer-icon" aria-hidden="true">
            {next?.prayer.icon ?? '🌙'}
          </span>
        </div>
        <div className="sh-n">
          <small>SHOLAT BERIKUTNYA · WIB</small>
          <b id="dashboard-next-prayer">{next?.prayer.name ?? 'Subuh'}</b>
          <span id="dashboard-prayer-time" className="sh-t">
            {next?.prayer.time ?? '04:30'}
          </span>
          <em>
            {'Dalam '}
            <span id="dashboard-countdown">
              {current
                ? [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
                    .map(pad)
                    .join(':')
                : '00:00:00'}
            </span>
          </em>
          <small id="dashboard-countdown-label">
            {next?.index === 1 ? 'MENUJU TERBIT' : 'MENUJU SALAT'}
          </small>
          <span id="dashboard-prayer-date" className="prayer-note">
            {!next || next.date === date ? 'Jadwal hari ini' : 'Jadwal besok'}
          </span>
        </div>
      </div>
      <div id="dashboard-prayer-list" className="pr">
        {today.map((prayer, index) => (
          <div
            key={prayer.name}
            className={next?.index === index ? 'prayer-slot active' : 'prayer-slot'}
            data-index={index}
            aria-current={next?.index === index ? 'true' : undefined}
          >
            <span className="prayer-slot-icon">{prayer.icon}</span>
            <span className="prayer-slot-name">{prayer.name}</span>
            <span className="prayer-slot-time">{prayer.time}</span>
          </div>
        ))}
      </div>
      <p className="shn">Waktu Indonesia Barat · Jadwal wilayah Jakarta</p>
    </article>
  )
}
