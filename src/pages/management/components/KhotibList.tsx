// "Kelola Khotib": the registered khotibs an admin can pick for a Friday. Adding and editing
// use the shared editor, which comes back here.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { resourceFor } from '@/constants/ResourceConstants'
import { useManagementStore, type IKhotibsState } from '@/store/useManagementStore'
import { usePortalStore } from '@/store/usePortalStore'
import { openCreate, openEdit, reconcile, removeItem } from '../managementController'
import { khotibUsage } from '../utils/khotibs'
import { ButtonIcon } from './ButtonIcon'

export function KhotibList({ view }: { view: IKhotibsState }) {
  const visible = useManagementStore((state) => state.mode === 'khotibs')
  const message = useManagementStore((state) => state.viewMessage)
  const notice = useManagementStore((state) => state.viewNotice)
  const reconcileVisible = useManagementStore((state) => state.reconcileVisible)
  const permissions = useManagementStore((state) => state.permissions)
  const schedules = usePortalStore((store) => store.state.khotib)
  const rootRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const resource = resourceFor('khotibs')
  const can = (action: 'create' | 'update' | 'delete') =>
    (permissions?.khotibs?.[action]?.access ?? 'none') !== 'none'

  useLayoutEffect(() => {
    const body = rootRef.current?.closest('.management-dialog-body')
    if (body && visible) body.scrollTop = view.scroll
  }, [visible, view.renderId, view.scroll])

  // Back from the editor, or after a delete, the focused control is gone: continue from "Tambah"
  // (a no-op while the dialog is still closed).
  useEffect(() => {
    const focused = document.activeElement
    if (
      !visible ||
      rootRef.current?.contains(focused) ||
      focused?.closest('.management-dialog-head')
    )
      return
    addRef.current?.focus({ preventScroll: true })
  }, [visible, view.renderId])

  if (!resource) return null
  return (
    <div ref={rootRef} className="khotib-manager">
      <div className="settings-section-head">
        <div className="settings-section-title">
          <p className="muted">
            Khotib di daftar ini dapat dipilih di jadwal Jumat. Mengubah nama juga memperbarui
            jadwal yang memakainya.
          </p>
        </div>
        <button
          ref={addRef}
          type="button"
          className="button settings-category-add"
          hidden={!can('create')}
          onClick={() => void openCreate(resource)}
        >
          + Tambah khotib
        </button>
      </div>
      {view.items.length ? (
        <ul className="settings-category-list" aria-label="Daftar khotib">
          {view.items.map((khotib) => {
            const usage = khotibUsage(schedules, khotib.name)
            return (
              <li key={khotib.id} className="settings-category-row">
                <span className="settings-category-name">{khotib.name}</span>
                <span className="khotib-usage muted">
                  {usage ? `${usage} jadwal` : 'Belum ada jadwal'}
                </span>
                <div className="settings-category-actions">
                  {can('update') ? (
                    <button
                      type="button"
                      className="button o s"
                      aria-label={`Ubah ${khotib.name}`}
                      onClick={() => void openEdit(resource, khotib.id)}
                    >
                      Ubah
                    </button>
                  ) : null}
                  {can('delete') ? (
                    <button
                      type="button"
                      className="button o s danger"
                      aria-label={`Hapus ${khotib.name}`}
                      onClick={() => void removeItem(resource, { ...khotib })}
                    >
                      Hapus
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="muted khotib-empty">Belum ada khotib terdaftar.</p>
      )}
      <div className="settings-footer">
        <p id="management-khotibs-error" className="settings-error" role="alert">
          {message}
        </p>
        <p id="management-khotibs-notice" className="settings-notice" role="status">
          {notice}
        </p>
        <div className="actions management-actions">
          <div className="management-actions-start">
            <button type="button" hidden={!reconcileVisible} onClick={() => void reconcile()}>
              <ButtonIcon icon="refresh" />
              <span>Periksa status terbaru</span>
            </button>
          </div>
          <div className="management-actions-end">
            <button type="button" className="button" data-management-close>
              <ButtonIcon icon="close" />
              <span>Tutup</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
