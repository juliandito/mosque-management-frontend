// `#management-settings-form`: the settings dialog in tabs (SETTINGS_TABS). It is one form with
// one "Simpan": inactive panels stay mounted (hidden) because values are read from the form.
// Remounted (keyed by renderId) on every render, so inputs start from the loaded values or the
// draft; the selected tab lives in the store to survive that.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  FULL_WIDTH_SETTINGS,
  resourceFor,
  SETTINGS_FIELDS,
  SETTINGS_GROUPS,
  SETTINGS_TABS,
  type TSettingsTab,
} from '@/constants/ResourceConstants'
import type { ISettings } from '@/interfaces/portal.interfaces'
import { useManagementStore, type ISettingsState } from '@/store/useManagementStore'
import { openCreate, openEdit, reconcile, removeItem, saveSettings } from '../managementController'
import { readInput } from '../utils/validateForm'
import { ButtonIcon } from './ButtonIcon'
import { FieldControl } from './FieldControl'
import { SettingsTabs } from './SettingsTabs'

const CATEGORY_GROUPS = [
  ['in', 'Pemasukan'],
  ['out', 'Pengeluaran'],
  ['both', 'Keduanya'],
] as const

const INVALID_CONTROL = 'input:invalid, select:invalid, textarea:invalid'

const selectTab = (settingsTab: TSettingsTab) => useManagementStore.setState({ settingsTab })

function dialogBody(): HTMLElement | null {
  return document.querySelector<HTMLElement>('#management-dialog .management-dialog-body')
}

function SettingsPanel({
  tab,
  active,
  children,
}: {
  tab: TSettingsTab
  active: TSettingsTab
  children: ReactNode
}) {
  return (
    <div
      id={`settings-panel-${tab}`}
      className="settings-panel"
      role="tabpanel"
      aria-labelledby={`settings-tab-${tab}`}
      hidden={tab !== active}
    >
      {children}
    </div>
  )
}

function FieldGroups({ tab, view }: { tab: TSettingsTab; view: ISettingsState }) {
  const { settings, draft } = view
  const draftFields = new Map(draft?.fields ?? [])
  return SETTINGS_GROUPS.filter((group) => group.tab === tab).map((group) => (
    <section key={group.title} className="settings-section">
      <div className="settings-section-title">
        <h3>{group.title}</h3>
        <p className="muted">{group.description}</p>
      </div>
      <div className="settings-grid">
        {group.keys.map((key) => {
          const field = SETTINGS_FIELDS.find((item) => item.key === key)
          if (!field) return null
          const loaded =
            key === 'hijri_offset' ? (settings.hijri_offset ?? 0) : settings[key as keyof ISettings]
          return (
            <div
              key={key}
              className={FULL_WIDTH_SETTINGS.has(key) ? 'settings-field is-full' : 'settings-field'}
            >
              <FieldControl
                field={field}
                value={draftFields.has(key) ? draftFields.get(key) : loaded}
              />
            </div>
          )
        })}
      </div>
    </section>
  ))
}

export function SettingsView({ view }: { view: ISettingsState }) {
  const { categories, canEdit, canDelete, draft } = view
  const mode = useManagementStore((state) => state.mode)
  const tab = useManagementStore((state) => state.settingsTab)
  const message = useManagementStore((state) => state.settingsMessage)
  const notice = useManagementStore((state) => state.settingsNotice)
  const submitDisabled = useManagementStore((state) => state.settingsSubmitDisabled)
  const reconcileVisible = useManagementStore((state) => state.reconcileVisible)
  const permissions = useManagementStore((state) => state.permissions)
  const can = (action: 'create' | 'update') => {
    const level = permissions?.categories?.[action]?.access
    return level !== undefined && level !== 'none'
  }
  const [checked, setChecked] = useState(() => {
    const restored = new Map(draft?.categories ?? [])
    return new Map(
      categories.map((category) => [
        String(category.id),
        restored.get(String(category.id)) ?? category.is_excluded,
      ]),
    )
  })
  const formRef = useRef<HTMLFormElement>(null)
  const categoryResource = resourceFor('categories')
  const visible = mode === 'settings'

  useLayoutEffect(() => {
    const body = dialogBody()
    if (body && visible) body.scrollTop = view.scroll
  }, [visible, view.renderId, view.scroll])

  // Back from the category editor or after a save the focused control is gone: continue from
  // the selected tab (a no-op while the dialog is still closed).
  useEffect(() => {
    const form = formRef.current
    const focused = document.activeElement
    if (!visible || !form || form.contains(focused) || focused?.closest('.management-dialog-head'))
      return
    form
      .querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
      ?.focus({ preventScroll: true })
  }, [visible])

  const changeTab = (next: TSettingsTab) => {
    selectTab(next)
    const body = dialogBody()
    if (body) body.scrollTop = 0
  }

  const checkedCount = categories.filter((category) => checked.get(String(category.id))).length
  const setAll = (value: boolean) =>
    setChecked(new Map(categories.map((category) => [String(category.id), value])))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    void saveSettings((key) => readInput(form, key), checked)
  }

  // The browser refuses to submit when a control in a hidden panel is invalid and cannot show
  // why, so open that panel before it focuses the control.
  const revealInvalid = (event: FormEvent<HTMLFormElement>) => {
    const first = event.currentTarget.querySelector(INVALID_CONTROL)
    if (first !== event.target) return
    const panel = first?.closest('[role="tabpanel"]')
    const target = SETTINGS_TABS.find((item) => panel?.id === `settings-panel-${item.id}`)
    if (target) flushSync(() => selectTab(target.id))
  }

  return (
    <form
      ref={formRef}
      id="management-settings-form"
      className="settings-form"
      onSubmit={submit}
      onInvalidCapture={revealInvalid}
      onChange={() => {
        if (notice) useManagementStore.setState({ settingsNotice: '' })
      }}
    >
      <SettingsTabs active={tab} onSelect={changeTab} />
      <SettingsPanel tab="profile" active={tab}>
        <FieldGroups tab="profile" view={view} />
      </SettingsPanel>
      <SettingsPanel tab="time" active={tab}>
        <FieldGroups tab="time" view={view} />
      </SettingsPanel>
      <SettingsPanel tab="categories" active={tab}>
        <div className="settings-section-head">
          <div className="settings-section-title">
            <h3>Kategori transaksi</h3>
            <p className="muted">
              Kategori yang dikecualikan tetap memengaruhi saldo BRI/CASH, tetapi tidak dihitung
              sebagai pemasukan atau pengeluaran.
            </p>
          </div>
          <button
            type="button"
            className="button settings-category-add"
            hidden={!can('create')}
            onClick={() => categoryResource && void openCreate(categoryResource)}
          >
            + Tambah kategori
          </button>
        </div>
        <div className="settings-exclusion-bar">
          <p
            id="settings-excluded-count"
            className="settings-exclusion-summary"
            aria-live="polite"
            data-empty={checkedCount ? 'false' : 'true'}
          >
            {checkedCount
              ? `${checkedCount} dari ${categories.length} kategori dikecualikan.`
              : 'Tidak ada kategori yang dikecualikan.'}
          </p>
          <div className="settings-exclusion-actions" hidden={!can('update')}>
            <button type="button" className="button o s" onClick={() => setAll(true)}>
              Pilih semua
            </button>
            <button type="button" className="button o s" onClick={() => setAll(false)}>
              Kosongkan
            </button>
          </div>
        </div>
        {CATEGORY_GROUPS.map(([type, title]) => {
          const group = categories
            .map((category, index) => ({ category, index }))
            .filter(({ category }) => category.type === type)
          if (!group.length) return null
          return (
            <section key={type} className="settings-category-group">
              <h4 id={`settings-categories-${type}`} data-type={type}>
                <span className="settings-category-icon">
                  <ButtonIcon icon={type} />
                </span>
                {title}
              </h4>
              <ul
                className="settings-category-list"
                aria-labelledby={`settings-categories-${type}`}
              >
                {group.map(({ category, index }) => {
                  const id = String(category.id)
                  return (
                    <li key={id} className="settings-category-row">
                      <span className="settings-category-name">{category.name}</span>
                      <label className="settings-category-toggle">
                        <input
                          type="checkbox"
                          name={`excluded-${id}`}
                          data-category-id={id}
                          aria-label={`Dikecualikan: ${category.name}`}
                          checked={checked.get(id) ?? false}
                          onChange={(event) => {
                            const value = event.currentTarget.checked
                            setChecked((current) => new Map(current).set(id, value))
                          }}
                        />
                        <span>Dikecualikan</span>
                      </label>
                      {canEdit[index] || canDelete[index] ? (
                        <div className="settings-category-actions">
                          {canEdit[index] ? (
                            <button
                              type="button"
                              className="button o s"
                              aria-label={`Ubah ${category.name}`}
                              onClick={() =>
                                categoryResource && void openEdit(categoryResource, category.id)
                              }
                            >
                              Ubah
                            </button>
                          ) : null}
                          {canDelete[index] ? (
                            <button
                              type="button"
                              className="button o s danger"
                              aria-label={`Hapus ${category.name}`}
                              onClick={() =>
                                categoryResource &&
                                void removeItem(categoryResource, {
                                  id: category.id,
                                  name: category.name,
                                })
                              }
                            >
                              Hapus
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </SettingsPanel>
      <div className="settings-footer">
        <p id="management-settings-error" className="settings-error" role="alert">
          {message}
        </p>
        <p id="management-settings-notice" className="settings-notice" role="status">
          {notice}
        </p>
        <div className="actions management-actions">
          <div className="management-actions-start">
            <button type="button" hidden={!reconcileVisible} onClick={() => void reconcile()}>
              <ButtonIcon icon="refresh" />
              <span>Periksa status terbaru</span>
            </button>
            <small className="muted" hidden={reconcileVisible}>
              Simpan berlaku untuk semua tab.
            </small>
          </div>
          <div className="management-actions-end">
            <button type="button" className="button" data-management-close>
              <ButtonIcon icon="close" />
              <span>Tutup</span>
            </button>
            <button type="submit" className="button primary" disabled={submitDisabled}>
              <ButtonIcon icon="check" />
              <span>Simpan</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
