// #exd: "Ekspor Excel" dialog. Port of KeuanganSection.astro markup + export handlers.
import { useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { jakartaParts } from '@/utils/islamic-dates'
import { MONTHS, type TExportScope } from '../utils/finance'
import type { IExportRequest } from '../hooks/useFinanceExport'

interface IExportDialogProps {
  open: boolean
  onClose: () => void
  busy: boolean
  error: string
  onSubmit: (request: Omit<IExportRequest, 'year' | 'pageRows'>) => void
}

export function ExportDialog({ open, onClose, busy, error, onSubmit }: IExportDialogProps) {
  const [scope, setScope] = useState<TExportScope>('page')
  const [month, setMonth] = useState(() => String(jakartaParts().month).padStart(2, '0'))
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    onSubmit({ scope, month, from, to })
  }

  return (
    <Dialog id="exd" aria-labelledby="finance-export-title" open={open} onClose={onClose}>
      <form id="finance-export-form" className="form-grid" onSubmit={submit}>
        <h3 id="finance-export-title">Ekspor Excel</h3>
        <p className="muted">
          Halaman saat ini mengikuti filter tabel. Semua transaksi dan rentang tanggal mencakup
          seluruh data; bulan tertentu mengikuti tahun terpilih. Berkas berisi sheet Sheet1 sesuai
          template.
        </p>
        <label>
          {'Cakupan '}
          <select
            id="finance-export-scope"
            value={scope}
            onChange={(event) => setScope(event.target.value as TExportScope)}
          >
            <option value="page">Halaman saat ini</option>
            <option value="all">Semua transaksi</option>
            <option value="month">Bulan tertentu</option>
            <option value="range">Rentang tanggal</option>
          </select>
        </label>
        <label id="finance-export-month-label" hidden={scope !== 'month'}>
          {'Bulan '}
          <select
            id="finance-export-month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          >
            {MONTHS.map((label, index) => (
              <option key={label} value={String(index + 1).padStart(2, '0')}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div id="finance-export-range" className="form-grid" hidden={scope !== 'range'}>
          <label>
            {'Dari '}
            <input
              id="finance-export-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            {'Sampai '}
            <input
              id="finance-export-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </div>
        <p id="finance-export-error" role="alert">
          {error}
        </p>
        <div className="actions">
          <button id="exs" className="button primary" type="submit" disabled={busy}>
            Unduh Excel
          </button>
          <button className="button" type="button" data-finance-close="exd" onClick={onClose}>
            Batal
          </button>
        </div>
      </form>
    </Dialog>
  )
}
