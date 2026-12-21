// `#management-fields` contents for one resource. Port of `renderForm` field building and the
// transaction type → category options rebuild. Remounted (keyed by renderId) on every render.
import { useState, type ChangeEvent } from 'react'
import type { IFieldOption } from '@/constants/ResourceConstants'
import type { ICategory } from '@/interfaces/portal.interfaces'
import {
  useControlVisible,
  useManagementStore,
  type IEditorState,
} from '@/store/useManagementStore'
import { registerKhotib } from '../managementController'
import { FieldControl } from './FieldControl'

function transactionCategoryOptions(
  categories: readonly ICategory[],
  type: string,
  selected: string,
  preserveHistorical: boolean,
): IFieldOption[] {
  const compatible = categories.filter(
    (category) => category.type === type || category.type === 'both',
  )
  const options = compatible.map((category) => ({ value: category.name, label: category.name }))
  if (
    selected &&
    !compatible.some((category) => category.name === selected) &&
    preserveHistorical
  ) {
    options.push({ value: selected, label: `${selected} (riwayat / di luar pilihan)` })
  }
  return options
}

/** Registered khotibs, plus the stored name when it is not (or no longer) registered. */
function khotibOptions(names: readonly string[], selected: string): IFieldOption[] {
  const options = [
    { value: '', label: 'Belum dijadwalkan' },
    ...names.map((name) => ({ value: name, label: name })),
  ]
  if (selected && !names.includes(selected))
    options.push({ value: selected, label: `${selected} (riwayat / di luar pilihan)` })
  return options
}

function initialValue(editor: IEditorState, key: string): unknown {
  const { resource, values } = editor
  const collection = resource.collection
  if ((collection === 'kajian_schedules' || collection === 'khotib_schedules') && key === 'date') {
    return String(values.date ?? '').slice(0, 10)
  }
  if (collection === 'kajian_schedules' && key === 'time_label' && !values.id) return 'Ba’da Zuhur'
  if (collection === 'transactions' && key === 'status' && !values[key]) return 'published'
  return values[key]
}

export function EditorFields({ editor }: { editor: IEditorState }) {
  const { resource, values, transactionCategories, khotibNames, speakerNames } = editor
  const canRegister = useControlVisible('khotibs', 'create')
  const isTransaction = resource.collection === 'transactions'
  const [categoryOptions, setCategoryOptions] = useState(() =>
    transactionCategoryOptions(
      transactionCategories,
      String(values.type ?? 'in'),
      String(values.category ?? ''),
      Boolean(values.id),
    ),
  )
  const [category, setCategory] = useState(() =>
    values.category === null || values.category === undefined ? '' : String(values.category),
  )

  const changeType = (event: ChangeEvent<HTMLSelectElement>) => {
    const type = event.currentTarget.value
    const compatible = transactionCategories.some(
      (item) => item.name === category && (item.type === type || item.type === 'both'),
    )
    setCategoryOptions(transactionCategoryOptions(transactionCategories, type, '', false))
    setCategory(compatible ? category : '')
    if (category && !compatible) {
      useManagementStore.setState({
        editorError:
          'Kategori lama tidak sesuai dengan jenis transaksi baru. Pilih kategori yang sesuai.',
      })
    }
  }

  return resource.fields.map((field) => {
    const value = initialValue(editor, field.key)
    if (isTransaction && field.key === 'category') {
      return (
        <FieldControl
          key={field.key}
          field={field}
          value={value}
          options={categoryOptions}
          selected={category}
          onSelect={setCategory}
        />
      )
    }
    if (resource.collection === 'khotib_schedules' && field.key === 'khotib_name') {
      const selected = String(value ?? '').trim()
      return (
        <FieldControl
          key={field.key}
          field={field}
          value={selected}
          options={khotibOptions(khotibNames, selected)}
          onCreate={canRegister ? registerKhotib : undefined}
        />
      )
    }
    if (resource.collection === 'kajian_schedules' && field.key === 'speaker') {
      return (
        <FieldControl
          key={field.key}
          field={field}
          value={value}
          options={speakerNames.map((name) => ({ value: name, label: name }))}
        />
      )
    }
    return (
      <FieldControl
        key={field.key}
        field={field}
        value={value}
        onChange={isTransaction && field.key === 'type' ? changeType : undefined}
      />
    )
  })
}
