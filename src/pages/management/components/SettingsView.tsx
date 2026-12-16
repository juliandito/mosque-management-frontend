// `#management-settings-form`. Port of `renderSettings` (Astro scripts/management.ts): mosque
// setting groups, category exclusion toggles, the category list and the footer. Remounted
// (keyed by renderId) on every render, so inputs start from the loaded values or the draft.
import { useLayoutEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  FULL_WIDTH_SETTINGS,
  resourceFor,
  SETTINGS_FIELDS,
  SETTINGS_GROUPS,
} from '@/constants/ResourceConstants'
import type { ICategory, ISettings } from '@/interfaces/portal.interfaces'
import { useManagementStore, type ISettingsState } from '@/store/useManagementStore'
import { openCreate, openEdit, removeItem, saveSettings } from '../managementController'
import { readInput } from '../utils/validateForm'
import { ButtonIcon } from './ButtonIcon'
import { FieldControl } from './FieldControl'

function SettingsSection({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="settings-section">
      <div className="settings-section-head">
        <div className="settings-section-title">
          <h3>{title}</h3>
          {description ? <p className="muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function chipClass(type: ICategory['type']): string {
  return `chip ${type === 'in' ? 'in2' : type === 'out' ? 'out2' : 'ex'}`
}

const EXCLUSION_GROUPS = [
  ['in', 'Pemasukan', 'Masuk'],
  ['out', 'Pengeluaran', 'Keluar'],
  ['both', 'Keduanya', 'Keduanya'],
] as const

export function SettingsView({ view }: { view: ISettingsState }) {
  const { settings, categories, canEdit, canDelete, draft } = view
  const message = useManagementStore((state) => state.settingsMessage)
  const submitDisabled = useManagementStore((state) => state.settingsSubmitDisabled)
  const permissions = useManagementStore((state) => state.permissions)
  const can = (action: 'create' | 'update') => {
    const level = permissions?.categories?.[action]?.access
    return level !== undefined && level !== 'none'
  }
  const draftFields = new Map(draft?.fields ?? [])
  const [checked, setChecked] = useState(() => {
    const restored = new Map(draft?.categories ?? [])
    return new Map(
      categories.map((category) => [
        String(category.id),
        restored.get(String(category.id)) ?? category.is_excluded,
      ]),
    )
  })
  const categoryResource = resourceFor('categories')

  useLayoutEffect(() => {
    const body = document.querySelector<HTMLElement>('#management-dialog .management-dialog-body')
    if (body) body.scrollTop = view.scroll
  }, [view.renderId, view.scroll])

  const toggleable = categories.filter((category) =>
    EXCLUSION_GROUPS.some(([type]) => type === category.type),
  )
  const checkedCount = toggleable.filter((category) => checked.get(String(category.id))).length
  const setAll = (value: boolean) =>
    setChecked(new Map(toggleable.map((category) => [String(category.id), value])))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    void saveSettings((key) => readInput(form, key), checked)
  }

  return (
    <form id="management-settings-form" className="form-grid settings-form" onSubmit={submit}>
      {SETTINGS_GROUPS.map((group) => (
        <SettingsSection key={group.title} title={group.title} description={group.description}>
          <div className="settings-grid">
            {group.keys.map((key) => {
              const field = SETTINGS_FIELDS.find((item) => item.key === key)
              if (!field) return null
              const loaded =
                key === 'hijri_offset'
                  ? (settings.hijri_offset ?? 0)
                  : settings[key as keyof ISettings]
              return (
                <div
                  key={key}
                  className={
                    FULL_WIDTH_SETTINGS.has(key) ? 'settings-field is-full' : 'settings-field'
                  }
                >
                  <FieldControl
                    field={field}
                    value={draftFields.has(key) ? draftFields.get(key) : loaded}
                  />
                </div>
              )
            })}
          </div>
        </SettingsSection>
      ))}
      <SettingsSection
        title="Pengecualian kategori"
        description="Kategori yang dikecualikan tetap memengaruhi saldo BRI/CASH, tetapi tidak dihitung sebagai pemasukan atau pengeluaran."
        action={
          <div className="settings-section-actions">
            <button
              type="button"
              className="button o s"
              hidden={!can('update')}
              onClick={() => setAll(true)}
            >
              Pilih semua
            </button>
            <button
              type="button"
              className="button o s"
              hidden={!can('update')}
              onClick={() => setAll(false)}
            >
              Kosongkan
            </button>
          </div>
        }
      >
        <p
          id="settings-excluded-count"
          className="settings-exclusion-summary"
          aria-live="polite"
          data-empty={checkedCount ? 'false' : 'true'}
        >
          {checkedCount
            ? `${checkedCount} dari ${toggleable.length} kategori dikecualikan dari laporan pemasukan/pengeluaran.`
            : 'Tidak ada kategori yang dikecualikan.'}
        </p>
        {EXCLUSION_GROUPS.map(([type, title, chip]) => {
          const group = categories.filter((category) => category.type === type)
          if (!group.length) return null
          return (
            <fieldset key={type} className="settings-exclusion-group">
              <legend>{title}</legend>
              <div className="settings-toggle-grid">
                {group.map((category) => {
                  const id = String(category.id)
                  const isChecked = checked.get(id) ?? false
                  return (
                    <label key={id} className="category-toggle" data-checked={String(isChecked)}>
                      <input
                        type="checkbox"
                        name={`excluded-${id}`}
                        data-category-id={id}
                        checked={isChecked}
                        onChange={(event) => {
                          const value = event.currentTarget.checked
                          setChecked((current) => new Map(current).set(id, value))
                        }}
                      />
                      <span className="category-toggle-name">{category.name}</span>
                      <span className={chipClass(type)}>{chip}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )
        })}
      </SettingsSection>
      <SettingsSection
        title="Kategori"
        description={`${categories.length} kategori terdaftar. Nama kategori dipakai pada transaksi dan laporan.`}
        action={
          <button
            type="button"
            className="button"
            hidden={!can('create')}
            onClick={() => categoryResource && void openCreate(categoryResource)}
          >
            + Tambah kategori
          </button>
        }
      >
        <ul className="settings-category-list">
          {categories.map((category, index) => (
            <li key={String(category.id)} className="settings-category-row">
              <div className="settings-category-info">
                <span className="settings-category-name">{category.name}</span>
                <div className="settings-category-meta">
                  <span className={chipClass(category.type)}>
                    {category.type === 'both'
                      ? 'Keduanya'
                      : category.type === 'in'
                        ? 'Pemasukan'
                        : 'Pengeluaran'}
                  </span>
                  {category.is_excluded ? <span className="chip ex">Dikecualikan</span> : null}
                </div>
              </div>
              {canEdit[index] || canDelete[index] ? (
                <div className="settings-category-actions">
                  {canEdit[index] ? (
                    <button
                      type="button"
                      className="button o s"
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
                      onClick={() =>
                        categoryResource &&
                        void removeItem(categoryResource, { id: category.id, name: category.name })
                      }
                    >
                      Hapus
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </SettingsSection>
      <p id="management-settings-error" className="settings-error" role="alert">
        {message}
      </p>
      <div className="actions management-actions settings-footer">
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
    </form>
  )
}
