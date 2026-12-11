// #dashboard: port of DashboardSection.astro + scripts/dashboard.ts. Clock-driven parts
// re-render every second; everything else only when the data or the Jakarta day changes.
import { ManagementButton } from '@/components/management/ManagementButton'
import type { ISectionProps } from '@/constants/ViewConstants'
import { useJakartaDate } from '@/hooks/useClock'
import { monthLabel } from '@/utils/dates'
import { CategorySpending } from './components/CategorySpending'
import { HeroCard } from './components/HeroCard'
import { KajianList } from './components/KajianList'
import { KpiGrid } from './components/KpiGrid'
import { NextFriday } from './components/NextFriday'
import { PrayerCard } from './components/PrayerCard'
import { VerseCard } from './components/VerseCard'
import { useDashboardFigures } from './hooks/useDashboardData'

export function DashboardSection({ hidden }: ISectionProps) {
  const date = useJakartaDate()
  const { balance, totals, categories } = useDashboardFigures(date)
  const isFriday = new Date(`${date}T12:00:00Z`).getUTCDay() === 5
  return (
    <section id="dashboard" className="dashboard" aria-label="Dashboard masjid" hidden={hidden}>
      <div id="fri" className="fri" hidden={!isFriday}>
        <span className="fk" aria-hidden="true">
          📖
        </span>
        <div>
          <b>Jumat Mubarak!</b>
          <span>Jangan lupa membaca Surat Al-Kahfi hari ini.</span>
        </div>
        <span className="ar" lang="ar" dir="rtl">
          سُورَةُ الْكَهْفِ
        </span>
      </div>

      <HeroCard date={date} total={balance.total} />
      <PrayerCard date={date} />
      <KpiGrid
        date={date}
        bri={balance.BRI}
        cash={balance.CASH}
        income={totals.income}
        expense={totals.expense}
      />
      <VerseCard date={date} />
      <a
        className="yt"
        href="https://www.youtube.com/@alhakambphmigas"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span className="ytp" aria-hidden="true">
          ▶
        </span>
        <span className="ytt">
          <small>SIMAK ONLINE</small>
          <b>Kajian dan Khutbah Jumat Dapat Disimak di YouTube</b>
          <span>Masjid Al-Hakam BPH Migas · @alhakambphmigas</span>
        </span>
        <span className="ytb">Tonton</span>
      </a>
      <div className="hd">
        <h2>Kajian Rutin Berikutnya</h2>
        <ManagementButton className="button o s" action="create" collection="kajian_schedules">
          + Tambah
        </ManagementButton>
      </div>
      <KajianList date={date} />
      <h2>Khotib Jumat Berikutnya</h2>
      <NextFriday date={date} />
      <h2>
        Ke Mana Dana Digunakan (
        <span id="dashboard-category-month">{monthLabel(new Date(`${date}T12:00:00+07:00`))}</span>)
      </h2>
      <CategorySpending categories={categories} />
    </section>
  )
}
