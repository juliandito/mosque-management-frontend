// Manager actions in the finance header: "+ Transaksi" split button and the settings gear.
// Port of the split-menu handlers in Astro scripts/finance.ts.
import { useEffect, useState } from 'react'
import { ManagementButton } from '@/components/management/ManagementButton'
import { FEATURE_TRANSACTION_IMPORT } from '@/constants/FeatureFlags'
import { useControlVisible } from '@/store/useManagementStore'

export function FinanceActions() {
  const [open, setOpen] = useState(false)
  const splitVisible = useControlVisible('transactions', 'create')

  useEffect(() => {
    if (!open) return
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Node | null)?.parentElement?.closest('.tx-split')) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="actions finance-action-bar">
      <div
        className="tx-split"
        data-management-action="create"
        data-management-collection="transactions"
        hidden={!splitVisible}
      >
        <ManagementButton className="tx-split-main" action="create" collection="transactions">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Transaksi
        </ManagementButton>
        <button
          id="tx-split-toggle"
          className="tx-split-toggle"
          type="button"
          aria-label="Opsi tambah transaksi"
          aria-haspopup="menu"
          aria-expanded={open ? 'true' : 'false'}
          onClick={(event) => {
            event.stopPropagation()
            setOpen((value) => !value)
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <div
          id="tx-split-menu"
          className="tx-split-menu"
          role="menu"
          hidden={!open}
          onClick={() => setOpen(false)}
        >
          <ManagementButton
            className="tx-split-item"
            role="menuitem"
            action="create"
            collection="transactions"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Input manual
          </ManagementButton>
          <ImportMenuItem />
        </div>
      </div>
      <ManagementButton
        className="btn-settings-icon"
        action="settings"
        collection="app_settings"
        aria-label="Pengaturan"
        title="Pengaturan"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </ManagementButton>
    </div>
  )
}

function ImportMenuItem() {
  // Deferred to a backend endpoint (doc §8): kept in the DOM, hidden while the flag is off.
  return (
    <ManagementButton
      className="tx-split-item"
      role="menuitem"
      action="import"
      collection="transactions"
      forceHidden={!FEATURE_TRANSACTION_IMPORT}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M14 3v4a1 1 0 0 0 1 1h4" />
        <path d="M5 13v-8a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2h-5.5m-9.5 -2h7m-3 -3l3 3l-3 3" />
      </svg>
      Impor Excel
    </ManagementButton>
  )
}
