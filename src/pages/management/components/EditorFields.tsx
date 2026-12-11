// `#management-fields` contents for one resource. Port of `renderForm` field building and the
// transaction type → category options rebuild. Remounted (keyed by renderId) on every render.
import { Fragment, useState, type ChangeEvent } from 'react'
import type { IFieldOption } from '@/constants/ResourceConstants'
import type { ICategory } from '@/interfaces/portal.interfaces'
import { useManagementStore, type IEditorState } from '@/store/useManagementStore'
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
  const options = [
    { value: '', label: 'Pilih kategori' },
    ...compatible.map((category) => ({ value: category.name, label: category.name })),
  ]
  if (
    selected &&
    !compatible.some((category) => category.name === selected) &&
    preserveHistorical
  ) {
    options.push({ value: selected, label: `${selected} (riwayat / di luar pilihan)` })
  }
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
  const { resource, values, transactionCategories, khotibNames } = editor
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
          selectValue={category}
          onChange={(event) => setCategory(event.currentTarget.value)}
        />
      )
    }
    if (resource.collection === 'khotib_schedules' && field.key === 'khotib_name') {
      return (
        <Fragment key={field.key}>
          <FieldControl field={field} value={value} list="management-khotib-names" />
          <datalist id="management-khotib-names">
            {khotibNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Fragment>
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
