// One labelled form control. Port of `fieldNode` (Astro scripts/management.ts): the same
// label > control > hint structure, ids and attributes. Inputs are uncontrolled: values are read
// from the form on submit. The initial value is assigned to the `value` property once on mount,
// as Astro did, so no `value` attribute / textarea text node appears and a select with an unknown
// value shows none. `search-select` fields keep their value in state (or in the caller).
import { useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import { SearchableSelect } from '@/components/ui/SearchableSelect'
import type { IField, IFieldOption } from '@/constants/ResourceConstants'
import { formatMoney, maskMoney } from '@/utils/money'

interface IFieldControlProps {
  field: IField
  value: unknown
  /** Replaces `field.options` (categories, khotibs, speakers). */
  options?: readonly IFieldOption[]
  /** Change handler of a native select. */
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void
  /** `search-select` only: controlled value and its change handler. */
  selected?: string
  onSelect?: (value: string) => void
  /** `search-select` only: offers to add an unknown name (see SearchableSelect). */
  onCreate?: (text: string) => Promise<string | null>
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value))

export function FieldControl(props: IFieldControlProps) {
  return props.field.kind === 'search-select' ? (
    <SearchField {...props} />
  ) : (
    <PlainField {...props} />
  )
}

function FieldHint({ id, children }: { id?: string; children?: string }) {
  return children ? (
    <small className="field-hint" id={id}>
      {children}
    </small>
  ) : null
}

function SearchField({ field, value, options, selected, onSelect, onCreate }: IFieldControlProps) {
  const id = `management-field-${field.key}`
  const hintId = field.hint ? `${id}-hint` : undefined
  const [own, setOwn] = useState(() => text(value))
  return (
    <div className="search-field">
      <label htmlFor={id}>{field.label}</label>
      <SearchableSelect
        id={id}
        name={field.key}
        options={options ?? field.options ?? []}
        value={selected ?? own}
        onChange={onSelect ?? setOwn}
        placeholder={field.placeholder}
        required={field.required}
        maxLength={field.maxLength}
        allowCustom={field.allowCustom}
        onCreate={onCreate}
        aria-describedby={hintId}
      />
      <FieldHint id={hintId}>{field.hint}</FieldHint>
    </div>
  )
}

function PlainField({ field, value, options, onChange }: IFieldControlProps) {
  const id = `management-field-${field.key}`
  const hintId = field.hint ? `${id}-hint` : undefined
  const initial =
    value === null || value === undefined
      ? undefined
      : field.kind === 'money'
        ? formatMoney(String(value))
        : String(value)
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>(null)
  useLayoutEffect(() => {
    if (ref.current && initial !== undefined) ref.current.value = initial
  }, [initial])
  const common = {
    ref,
    name: field.key,
    id,
    required: Boolean(field.required),
    dir: field.dir,
    'aria-describedby': hintId,
  }
  let control
  if (field.kind === 'textarea') {
    control = <textarea rows={3} {...common} maxLength={field.maxLength} />
  } else if (field.kind === 'select') {
    control = (
      <select {...common} onChange={onChange}>
        {(options ?? field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  } else {
    const type = field.kind === 'date' ? 'date' : field.kind === 'number' ? 'number' : 'text'
    control = (
      <input
        type={type}
        {...(field.kind === 'money'
          ? {
              inputMode: 'numeric' as const,
              autoComplete: 'off',
              onInput: (event: { currentTarget: HTMLInputElement }) =>
                maskMoney(event.currentTarget),
            }
          : {})}
        step={field.kind === 'number' ? (field.step ?? '1') : undefined}
        {...common}
        maxLength={field.maxLength}
      />
    )
  }
  return (
    <label htmlFor={id}>
      {field.label}
      {control}
      <FieldHint id={hintId}>{field.hint}</FieldHint>
    </label>
  )
}
