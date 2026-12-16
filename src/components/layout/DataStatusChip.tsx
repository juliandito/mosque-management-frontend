// #data-status: port of `updateDataStatus` in Astro scripts/app.ts.
import { usePortalStore } from '@/store/usePortalStore'

export function DataStatusChip() {
  const status = usePortalStore((store) => store.status)
  const error = usePortalStore((store) => store.error)
  const dataSource = usePortalStore((store) => store.dataSource)
  const refresh = usePortalStore((store) => store.refresh)
  const message =
    status === 'loading'
      ? 'Memuat informasi masjid…'
      : status === 'error'
        ? `Data tidak tersedia: ${error}`
        : dataSource === 'api'
          ? ''
          : '◌ Mode pratinjau · Data contoh lokal, bukan laporan resmi'
  return (
    <span id="data-status" className="chip data-status" role="status" hidden={!message}>
      <span id="data-status-text">{message}</span>{' '}
      <button
        id="data-retry"
        type="button"
        hidden={status !== 'error'}
        onClick={() => void refresh().catch(() => undefined)}
      >
        Coba lagi
      </button>
    </span>
  )
}
