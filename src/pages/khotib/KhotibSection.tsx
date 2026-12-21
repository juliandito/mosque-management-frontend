// #khotib + #mkd: port of KhotibSection.astro + scripts/khotib.ts. Like Astro, the
// announcement dialog is a sibling of the section inside <main>.
import { useRef, useState } from 'react'
import type { ISectionProps } from '@/constants/ViewConstants'
import { ManagementButton } from '@/components/management/ManagementButton'
import { useAuthStore } from '@/store/useAuthStore'
import { usePortalStore } from '@/store/usePortalStore'
import { jakartaParts } from '@/utils/islamic-dates'
import { FridayList, MonthTabs } from './components/KhotibCalendar'
import { MaklumatDialog, type IMaklumatDialogHandle } from './components/MaklumatDialog'

export function KhotibSection({ hidden }: ISectionProps) {
  const [initial] = useState(() => jakartaParts())
  const [year, setYear] = useState(initial.year)
  const [month, setMonth] = useState(initial.month)
  const khotib = usePortalStore((store) => store.state.khotib)
  const signedIn = useAuthStore((state) => state.status === 'signed-in')
  const dialog = useRef<IMaklumatDialogHandle>(null)
  const years = Array.from({ length: 21 }, (_, index) => initial.year - 10 + index)

  return (
    <>
      <section id="khotib" aria-labelledby="khotib-title" hidden={hidden}>
        <div className="kh-heading">
          <div className="kh-title">
            <h2 id="khotib-title">Jadwal Khotib Jumat</h2>
            <label htmlFor="kh-year">
              {'Tahun '}
              <select
                id="kh-year"
                aria-label="Tahun jadwal"
                value={String(year)}
                onChange={(event) => setYear(Number(event.target.value))}
              >
                {years.map((value) => (
                  <option key={value} value={String(value)}>
                    {String(value)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="actions">
            <ManagementButton className="btn o s" action="manage-khotibs" collection="khotibs">
              Kelola Khotib
            </ManagementButton>
            <button
              id="mk-open"
              type="button"
              className="btn s"
              data-auth
              hidden={!signedIn}
              onClick={() => dialog.current?.open()}
            >
              Susun Maklumat
            </button>
          </div>
        </div>
        <MonthTabs month={month} onSelect={setMonth} />
        <FridayList year={year} month={month} khotib={khotib} />
      </section>
      <MaklumatDialog ref={dialog} />
    </>
  )
}
