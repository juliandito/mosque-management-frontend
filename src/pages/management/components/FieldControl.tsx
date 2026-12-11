// One labelled form control. Port of `fieldNode` (Astro scripts/management.ts): the same
// label > control > hint structure, ids and attributes. Inputs are uncontrolled (values are
// read from the form on submit), except where a caller passes `selectValue`/`onChange`.
// The initial value is assigned to the `value` property once on mount, as Astro did, so no
// `value` attribute / textarea text node appears and a select with an unknown value shows none.
import { useLayoutEffect, useRef, type ChangeEvent } from 'react'
import type { IField, IFieldOption } from '@/constants/ResourceConstants'
import { formatMoney, maskMoney } from '@/utils/money'

interface IFieldControlProps {
  field: IField
  value: unknown
  /** Replaces `field.options` (transaction categories). */
  options?: readonly IFieldOption[]
  /** `list` attribute (khotib name suggestions). */
  list?: string
  /** Controlled select value and change handler. */
  selectValue?: string
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void
}

export function FieldControl({
  field,
  value,
  options,
  list,
  selectValue,
  onChange,
}: IFieldControlProps) {
  const id = `management-field-${field.key}`
  const hintId = field.hint ? `${id}-hint` : undefined
  const initial =
    value === null || value === undefined
      ? undefined
      : field.kind === 'money'
        ? formatMoney(String(value))
        : String(value)
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>(null)
  const controlled = selectValue !== undefined
  useLayoutEffect(() => {
    if (ref.current && !controlled && initial !== undefined) ref.current.value = initial
  }, [controlled, initial])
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
    const items = (options ?? field.options ?? []).map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))
    control = controlled ? (
      <select {...common} value={selectValue} onChange={onChange}>
        {items}
      </select>
    ) : (
      <select {...common} onChange={onChange}>
        {items}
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
        list={list}
      />
    )
  }
  return (
    <label htmlFor={id}>
      {field.label}
      {control}
      {field.hint ? (
        <small className="field-hint" id={hintId}>
          {field.hint}
        </small>
      ) : null}
    </label>
  )
}
