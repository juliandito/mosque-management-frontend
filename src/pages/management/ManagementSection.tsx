// Management status bar + shared management <dialog> (ManagementSection.astro). The dialog
// shows one mode at a time (TDialogMode); flows live in managementController.ts.
import { useEffect, type FormEvent, type MouseEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { useManagementStore } from '@/store/useManagementStore'
import { EditorFields } from './components/EditorFields'
import { ImportForm } from './components/ImportForm'
import { KhotibList } from './components/KhotibList'
import { SettingsView } from './components/SettingsView'
import {
  reconcile,
  removeItem,
  returnToList,
  startManagement,
  submitEditor,
} from './managementController'
import { readInput } from './utils/validateForm'

const icon = {
  className: 'button-icon',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

const closeDialog = () => useManagementStore.setState({ open: false, wide: false })

/** Any `[data-management-close]` inside the dialog closes it (Astro used a document listener). */
function closeOnMarkedButton(event: MouseEvent<HTMLDialogElement>) {
  if (event.target instanceof Element && event.target.closest('[data-management-close]'))
    closeDialog()
}

export function ManagementSection() {
  const status = useManagementStore((state) => state.status)
  const open = useManagementStore((state) => state.open)
  const wide = useManagementStore((state) => state.wide)
  const mode = useManagementStore((state) => state.mode)
  const title = useManagementStore((state) => state.title)
  const editor = useManagementStore((state) => state.editor)
  const settings = useManagementStore((state) => state.settings)
  const khotibs = useManagementStore((state) => state.khotibs)
  const importView = useManagementStore((state) => state.importView)
  const settingsLoading = useManagementStore((state) => state.settingsLoading)
  const editorError = useManagementStore((state) => state.editorError)
  const reconcileVisible = useManagementStore((state) => state.reconcileVisible)
  const saveDisabled = useManagementStore((state) => state.saveDisabled)

  useEffect(() => startManagement(), [])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    void submitEditor((key) => readInput(form, key))
  }

  return (
    <>
      <p
        id="management-status"
        className="management-toast"
        role={status.isError ? 'alert' : 'status'}
        aria-live="polite"
      >
        {status.text}
      </p>
      <Dialog
        id="management-dialog"
        className={wide ? 'is-settings' : undefined}
        data-mode={mode}
        aria-labelledby="management-dialog-title"
        open={open}
        onClose={closeDialog}
        onClick={closeOnMarkedButton}
      >
        <header className="management-dialog-head">
          <h2 id="management-dialog-title">{title}</h2>
          <button
            className="management-dialog-close"
            type="button"
            data-management-close
            aria-label="Tutup dialog"
          >
            <svg {...icon} className={undefined}>
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div className="management-dialog-body">
          <div id="management-editor-view" hidden={mode !== 'editor'}>
            <form id="management-form" className="form-grid" onSubmit={submit}>
              <div id="management-fields" className="form-grid">
                {editor ? <EditorFields key={editor.renderId} editor={editor} /> : null}
              </div>
              <p id="management-error" role="alert">
                {editorError}
              </p>
              <div className="actions management-actions">
                <div className="management-actions-start">
                  <button
                    id="management-delete"
                    className="danger"
                    type="button"
                    hidden={!editor?.deleteVisible}
                    onClick={() =>
                      editor?.values.id && void removeItem(editor.resource, editor.values)
                    }
                  >
                    <svg {...icon}>
                      <path d="M4 7h16" />
                      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
                      <path d="m6 7 .9 12.1a1 1 0 0 0 1 .9h8.2a1 1 0 0 0 1-.9L18 7" />
                      <path d="M10 11v5M14 11v5" />
                    </svg>
                    <span>Hapus</span>
                  </button>
                  <button
                    id="management-reconcile-dialog"
                    type="button"
                    hidden={!reconcileVisible}
                    onClick={() => void reconcile()}
                  >
                    <svg {...icon}>
                      <path d="M20 11a8 8 0 1 0-1.8 6.4" />
                      <path d="M20 4v7h-7" />
                    </svg>
                    <span>Periksa status terbaru</span>
                  </button>
                </div>
                <div className="management-actions-end">
                  <button
                    className="button"
                    type="button"
                    data-management-close={editor?.returnTo ? undefined : true}
                    onClick={editor?.returnTo ? returnToList : undefined}
                  >
                    <svg {...icon}>
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                    <span>Batal</span>
                  </button>
                  <button
                    id="management-save"
                    className="button primary"
                    type="submit"
                    disabled={saveDisabled}
                  >
                    <svg {...icon}>
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                    <span>Simpan</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
          <div id="management-settings-host" hidden={mode !== 'settings'}>
            {settingsLoading ? (
              <p className="muted settings-loading">Memuat pengaturan dan kategori…</p>
            ) : settings ? (
              <SettingsView key={settings.renderId} view={settings} />
            ) : null}
          </div>
          <div id="management-khotibs-host" hidden={mode !== 'khotibs'}>
            {khotibs ? <KhotibList view={khotibs} /> : null}
          </div>
          <div id="management-import-host" hidden={mode !== 'import'}>
            {importView ? <ImportForm key={importView.renderId} view={importView} /> : null}
          </div>
        </div>
      </Dialog>
    </>
  )
}
