// Excel import view (`#management-import-host`). Markup, ids and texts follow Astro
// openImport; the workbook is uploaded to the backend, which parses and validates it.
import { Fragment, useRef, type FormEvent } from 'react'
import type { ITransactionImportRow } from '@/interfaces/portal.interfaces'
import type { IImportState } from '@/store/useManagementStore'
import { formatMoney } from '@/utils/money'
import {
  reconcileImport,
  resetImport,
  saveImport,
  setImportIncludeDuplicates,
  validateImport,
} from '../managementController'
import { ButtonIcon } from './ButtonIcon'

/** Example workbook (built by tools/build-import-template.py, served from public/). */
const IMPORT_TEMPLATE_URL = `${import.meta.env.BASE_URL}excel/template-impor-keuangan.xlsx`
const IMPORT_TEMPLATE_NAME = 'Template Impor Keuangan.xlsx'

function duplicateLine(row: ITransactionImportRow): string {
  const origin = row.reason === 'file' ? ' (berulang dalam berkas)' : ''
  return `Baris ${row.line}: ${row.date} · ${row.via} · ${row.category} · ${row.type === 'in' ? 'Masuk' : 'Keluar'} Rp ${formatMoney(row.amount)} · ${row.description}${origin}`
}

function duplicateWarning(rows: ITransactionImportRow[]): string {
  const inFile = rows.filter((row) => row.reason === 'file').length
  if (!inFile)
    return `Peringatan: ditemukan ${rows.length} transaksi duplikat yang sudah ada di data.`
  return `Peringatan: ditemukan ${rows.length} transaksi duplikat (${rows.length - inFile} sudah ada di data, ${inFile} berulang dalam berkas).`
}

export function ImportForm({ view }: { view: IImportState }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const selectedFile = () => fileInput.current?.files?.[0]
  const duplicates = view.result?.duplicateRows ?? []

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void validateImport(selectedFile())
  }

  return (
    <form id="management-import-form" className="form-grid" onSubmit={submit}>
      <p className="muted">
        Pilih berkas Excel (.xlsx) sesuai template dengan kolom TANGGAL, SOURCE, KATEGORI, UANG
        MASUK, UANG KELUAR, dan Keterangan. Maksimal 500 baris transaksi.
      </p>
      <div className="import-template">
        <div className="import-template-text">
          <strong>Belum punya formatnya?</strong>
          <span>Contoh berisi kolom wajib, contoh isian, dan daftar kategori.</span>
        </div>
        <a
          id="management-import-template"
          className="button import-template-link"
          href={IMPORT_TEMPLATE_URL}
          download={IMPORT_TEMPLATE_NAME}
        >
          <ButtonIcon icon="download" />
          <span>Unduh template</span>
        </a>
      </div>
      <label>
        Berkas Excel
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx"
          required
          name="workbook"
          onChange={resetImport}
        />
      </label>
      <p id="management-import-error" className="import-status-error" role="alert">
        {view.errors.map((message, index) => (
          <Fragment key={index}>
            {index > 0 ? <br /> : null}
            {message}
          </Fragment>
        ))}
      </p>
      <p id="management-import-preview" className="import-status-ok">
        {view.preview}
      </p>
      <div id="management-import-dupes">
        {duplicates.length ? (
          <>
            <p className="import-status-error" role="status">
              {duplicateWarning(duplicates)}
            </p>
            <label>
              <input
                type="checkbox"
                checked={view.includeDuplicates}
                onChange={(event) => setImportIncludeDuplicates(event.currentTarget.checked)}
              />
              {` Sertakan ${duplicates.length} transaksi duplikat saat menyimpan`}
            </label>
            <ul className="muted">
              {duplicates.map((row) => (
                <li key={row.line}>{duplicateLine(row)}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      <div className="actions management-actions management-import-actions">
        <button type="submit" className="button import-btn-ghost">
          <ButtonIcon icon="check" />
          <span>Validasi berkas</span>
        </button>
        <button
          type="button"
          hidden={!view.reconcileVisible}
          onClick={() => void reconcileImport()}
        >
          <ButtonIcon icon="refresh" />
          <span>Periksa status terbaru</span>
        </button>
        <div className="management-actions-end">
          <button type="button" className="button import-btn-text" data-management-close>
            Batal
          </button>
          <button
            type="button"
            className="button primary import-btn-primary"
            disabled={view.saveDisabled}
            onClick={() => void saveImport(selectedFile())}
          >
            <ButtonIcon icon="save" />
            <span>Simpan transaksi</span>
          </button>
        </div>
      </div>
    </form>
  )
}
