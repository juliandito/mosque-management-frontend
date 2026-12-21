// #mkd: "Susun Maklumat Jumat". Port of the dialog handlers in Astro scripts/khotib.ts. The
// inputs stay uncontrolled (as in Astro): handlers read and write them through the form. Only the
// khotib is state: a search over the registered khotibs that also accepts a substitute's name.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { SearchableSelect, type ISearchableOption } from '@/components/ui/SearchableSelect'
import { isSignedIn } from '@/services/auth.service'
import { listKhotibs } from '@/services/khotibs.service'
import { selectPublishedTransactions, usePortalStore } from '@/store/usePortalStore'
import { announcementTotals } from '@/utils/accounting'
import { shiftDate } from '@/utils/dates'
import { nextFriday, prayerTimes } from '@/utils/islamic-dates'
import {
  AMOUNT_KEYS,
  buildAnnouncement,
  downloadAnnouncementPdf,
  friday,
  period,
  type IAnnouncement,
  type TAmountKey,
} from '../utils/announcement'

export interface IMaklumatDialogHandle {
  open: () => void
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba kembali.'

function requireAdmin(): void {
  if (!isSignedIn()) throw new Error('Silakan masuk terlebih dahulu.')
}

export const MaklumatDialog = forwardRef<IMaklumatDialogHandle>(
  function MaklumatDialog(_props, ref) {
    const formRef = useRef<HTMLFormElement>(null)
    const outputRef = useRef<HTMLTextAreaElement>(null)
    const dateRef = useRef<HTMLInputElement>(null)
    const [open, setOpen] = useState(false)
    const [error, setError] = useState('')
    const [status, setStatus] = useState('')
    const [hasOutput, setHasOutput] = useState(false)
    const [pdfBusy, setPdfBusy] = useState(false)
    const [khatib, setKhatib] = useState('')
    const [khotibOptions, setKhotibOptions] = useState<ISearchableOption[]>([])

    const field = (id: string) => formRef.current!.querySelector<HTMLInputElement>(`#${id}`)!
    const textArea = (id: string) => formRef.current!.querySelector<HTMLTextAreaElement>(`#${id}`)!

    const invalidate = () => {
      if (outputRef.current) outputRef.current.value = ''
      setHasOutput(false)
      setStatus('')
    }
    const readPeriod = () =>
      period({
        date: field('mk-date').value,
        from: field('mk-from').value,
        to: field('mk-to').value,
      })
    const fillMoney = () => {
      requireAdmin()
      const { from, to } = readPeriod()
      const store = usePortalStore.getState()
      // Amounts are published-only (doc §1.2.8).
      const totals = announcementTotals(
        selectPublishedTransactions(store),
        store.state.excludedCategoryNames,
        from,
        to,
      )
      AMOUNT_KEYS.forEach((key) => {
        field(`mk-${key}`).value = String(totals[key])
      })
      invalidate()
    }
    const loadFriday = () => {
      const date = friday(field('mk-date').value)
      const record = usePortalStore
        .getState()
        .state.khotib.find((item) => item.date.slice(0, 10) === date)
      setKhatib(record?.name || '')
      field('mk-off').checked = Boolean(record?.off)
      field('mk-from').value = shiftDate(date, -14)
      field('mk-to').value = shiftDate(date, -1)
      const prayer = prayerTimes(date).find((item) =>
        /^(dzuhur|zuhur|dhuhr)$/i.test(item.name.trim()),
      )
      field('mk-prayer').value = prayer?.time.match(/\d{2}:\d{2}/)?.[0] || ''
      invalidate()
    }
    const generate = (): IAnnouncement => {
      requireAdmin()
      const result = buildAnnouncement({
        date: field('mk-date').value,
        from: field('mk-from').value,
        to: field('mk-to').value,
        khatib,
        prayer: field('mk-prayer').value,
        off: field('mk-off').checked,
        amounts: Object.fromEntries(
          AMOUNT_KEYS.map((key) => [key, field(`mk-${key}`).value]),
        ) as Record<TAmountKey, string>,
        donorList: textArea('mk-donor-list').value,
        goalName: field('mk-goal-name').value,
        goal: field('mk-goal').value,
        raised: field('mk-raised').value,
      })
      outputRef.current!.value = result.text
      setHasOutput(true)
      return result
    }

    useImperativeHandle(ref, () => ({
      open: () => {
        if (!isSignedIn()) return
        setError('')
        field('mk-date').value = nextFriday()
        try {
          loadFriday()
          fillMoney()
        } catch (failure) {
          setError(errorMessage(failure))
        }
        setOpen(true)
        // Suggestions only: without them the name can still be typed.
        listKhotibs().then(
          (khotibs) => setKhotibOptions(khotibs.map(({ name }) => ({ value: name, label: name }))),
          () => undefined,
        )
      },
    }))

    const onSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      setError('')
      try {
        generate()
      } catch (failure) {
        invalidate()
        setError(errorMessage(failure))
      }
    }
    const onDateChange = () => {
      setError('')
      invalidate()
      try {
        loadFriday()
        fillMoney()
      } catch (failure) {
        setError(errorMessage(failure))
      }
    }
    // Native `change` (React's onChange fires on every input event).
    const onDateChangeRef = useRef(onDateChange)
    useEffect(() => {
      onDateChangeRef.current = onDateChange
    })
    useEffect(() => {
      const input = dateRef.current!
      const listener = () => onDateChangeRef.current()
      input.addEventListener('change', listener)
      return () => input.removeEventListener('change', listener)
    }, [])
    const onFill = () => {
      setError('')
      try {
        fillMoney()
      } catch (failure) {
        setError(errorMessage(failure))
      }
    }
    const onCopy = async () => {
      try {
        const result = generate()
        try {
          await navigator.clipboard.writeText(result.text)
          setStatus('Teks maklumat berhasil disalin.')
        } catch {
          outputRef.current!.focus()
          outputRef.current!.select()
          setStatus('Teks telah dipilih. Tekan Ctrl+C atau gunakan menu Salin.')
        }
      } catch (failure) {
        setError(errorMessage(failure))
      }
    }
    const onPdf = async () => {
      try {
        const data = generate()
        setPdfBusy(true)
        await downloadAnnouncementPdf(data, requireAdmin)
        setStatus('PDF maklumat berhasil dibuat.')
      } catch (failure) {
        setError(errorMessage(failure))
      } finally {
        setPdfBusy(false)
        setHasOutput(outputRef.current?.value !== '')
      }
    }

    return (
      <Dialog id="mkd" aria-labelledby="mk-title" open={open} onClose={() => setOpen(false)}>
        <h2 id="mk-title">Susun Maklumat Jumat</h2>
        <form id="mk-form" ref={formRef} onSubmit={onSubmit} onInput={invalidate}>
          <div className="form-grid">
            <label>
              Tanggal Jumat <input id="mk-date" ref={dateRef} type="date" required />
            </label>
            <div className="search-field">
              <label htmlFor="mk-khatib">Khotib</label>
              <SearchableSelect
                id="mk-khatib"
                options={khotibOptions}
                value={khatib}
                onChange={(name) => {
                  setKhatib(name)
                  invalidate()
                }}
                placeholder="Cari atau ketik nama"
                maxLength={200}
                allowCustom
              />
            </div>
            <label>
              Waktu Dzuhur (WIB) <input id="mk-prayer" type="time" required />
            </label>
            <label className="checkbox-label">
              <input id="mk-off" type="checkbox" /> Libur / tidak ada pelaksanaan Jumat
            </label>
            <label>
              Awal periode <input id="mk-from" type="date" required />
            </label>
            <label>
              Akhir periode <input id="mk-to" type="date" required />
            </label>
          </div>
          <button id="mk-fill" className="button" type="button" onClick={onFill}>
            Isi Angka dari Data Keuangan
          </button>
          <div className="form-grid">
            <label>
              {'Saldo awal (Rp) '}
              <input id="mk-opening" type="number" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Infaq Jumat (Rp) '}
              <input id="mk-infaq" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Donasi donatur (Rp) '}
              <input id="mk-donors" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Pemasukan lainnya (Rp) '}
              <input id="mk-other" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Pengeluaran operasional (Rp) '}
              <input id="mk-operational" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Pengeluaran kajian (Rp) '}
              <input id="mk-study" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Pengeluaran sarana (Rp) '}
              <input id="mk-facilities" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Daftar donatur (opsional, satu per baris) '}
              <textarea id="mk-donor-list" rows={3} maxLength={20000}></textarea>
            </label>
            <label>
              {'Tujuan penggalangan dana (opsional) '}
              <input id="mk-goal-name" type="text" maxLength={500} />
            </label>
            <label>
              {'Target penggalangan (Rp) '}
              <input id="mk-goal" type="number" min="0" step="1" defaultValue="0" required />
            </label>
            <label>
              {'Dana terkumpul (Rp) '}
              <input id="mk-raised" type="number" min="0" step="1" defaultValue="0" required />
            </label>
          </div>
          <p id="mk-error" role="alert">
            {error}
          </p>
          <div className="actions">
            <button id="mkg" className="button primary" type="submit">
              Buat Maklumat
            </button>
            <button
              id="mk-copy"
              className="button"
              type="button"
              disabled={!hasOutput}
              onClick={() => void onCopy()}
            >
              Salin Teks
            </button>
            <button
              id="mkp"
              className="button"
              type="button"
              disabled={!hasOutput || pdfBusy}
              onClick={() => void onPdf()}
            >
              Unduh PDF
            </button>
            <button
              className="button"
              type="button"
              data-close-dialog="mkd"
              onClick={() => setOpen(false)}
            >
              Tutup
            </button>
          </div>
        </form>
        <label htmlFor="mk-output">Teks maklumat (dapat dipilih dan disalin)</label>
        <textarea id="mk-output" ref={outputRef} rows={20} readOnly></textarea>
        <p id="mk-status" className="muted" role="status">
          {status}
        </p>
      </Dialog>
    )
  },
)
