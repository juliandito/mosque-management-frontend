// A select with a search box (ARIA combobox with a listbox popup), for lists that are long or
// grow. Short or ordered lists (type, month, …) keep the native <select>.
//
// The visible input shows the selected label and holds `id`; a hidden input holds `name` and the
// value, so forms read it like any other control. The label must not wrap this component: a
// click on an option inside a <label> would focus the input again. Use:
//
//   <div className="search-field">
//     <label htmlFor="x">Kategori</label>
//     <SearchableSelect id="x" options={options} value={value} onChange={setValue} />
//   </div>
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { matchesSearch, searchKey } from '@/utils/search'

export interface ISearchableOption {
  value: string
  label: string
}

interface ISearchableSelectProps {
  id: string
  /** An option with value '' clears the selection; its label is the default placeholder. */
  options: readonly ISearchableOption[]
  value: string
  onChange: (value: string) => void
  /** Form control name. */
  name?: string
  placeholder?: string
  required?: boolean
  maxLength?: number
  /** Options are suggestions: any typed text is a valid value. */
  allowCustom?: boolean
  /** Offers `+ Tambah “text”` when no option has that label. Resolves to the value to select, or
   * null when it could not be added (the caller reports why). */
  onCreate?: (text: string) => Promise<string | null>
  'aria-label'?: string
  'aria-describedby'?: string
}

const POPUP_MAX_HEIGHT = 280
const POPUP_MIN_WIDTH = 220
const GAP = 7 // clears the focus ring
const EDGE = 8

/** Places the popup under the input, or above it when that side has more room. Coordinates are
 * kept inside the visual viewport, which excludes a phone's on-screen keyboard. */
function placePopup(input: HTMLElement, popup: HTMLElement): void {
  const box = input.getBoundingClientRect()
  const view = window.visualViewport
  const top = view?.offsetTop ?? 0
  const bottom = top + (view?.height ?? window.innerHeight)
  const right = (view?.offsetLeft ?? 0) + (view?.width ?? window.innerWidth)
  const below = bottom - box.bottom - GAP - EDGE
  const above = box.top - top - GAP - EDGE
  popup.style.maxHeight = `${POPUP_MAX_HEIGHT}px`
  const wanted = popup.offsetHeight
  const up = below < wanted && above > below
  const height = Math.min(wanted, Math.max(up ? above : below, 0))
  const width = Math.min(Math.max(box.width, POPUP_MIN_WIDTH), right - 2 * EDGE)
  popup.style.maxHeight = `${height}px`
  popup.style.width = `${width}px`
  popup.style.left = `${Math.max(EDGE, Math.min(box.left, right - EDGE - width))}px`
  popup.style.top = `${up ? box.top - GAP - height : box.bottom + GAP}px`
}

export function SearchableSelect({
  id,
  options,
  value,
  onChange,
  name,
  placeholder,
  required,
  maxLength,
  allowCustom = false,
  onCreate,
  ...aria
}: ISearchableSelectProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  /** Text typed since the list opened; null shows the selection and every option. */
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(-1)
  const [creating, setCreating] = useState(false)

  const emptyOption = options.find((option) => option.value === '')
  const typed = query?.trim() ?? ''
  const shown = typed
    ? options.filter((option) => option.value && matchesSearch(option.label, typed))
    : options
  const canCreate =
    Boolean(onCreate && typed) &&
    !options.some((option) => option.label.trim().toLowerCase() === typed.toLowerCase())
  const count = shown.length + (canCreate ? 1 : 0)
  // Suggestions disappear when nothing matches; a strict list says so.
  const popupVisible = open && (count > 0 || !allowCustom)
  const selectedLabel = value
    ? (options.find((option) => option.value === value)?.label ?? value)
    : ''
  const listId = `${id}-list`
  const optionId = (index: number) => `${id}-option-${index}`

  useLayoutEffect(() => {
    const input = inputRef.current
    const popup = popupRef.current
    if (!popupVisible || !input || !popup) return
    // The top layer keeps scrolling dialogs from clipping the list.
    if (typeof popup.showPopover === 'function' && !popup.matches(':popover-open'))
      popup.showPopover()
    const place = (event?: Event) => {
      if (event?.target !== popup) placePopup(input, popup)
    }
    place()
    const view = window.visualViewport
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    view?.addEventListener('resize', place)
    view?.addEventListener('scroll', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      view?.removeEventListener('resize', place)
      view?.removeEventListener('scroll', place)
    }
  }, [popupVisible, count])

  // Not scrollIntoView: it would also scroll the dialog behind the list.
  useLayoutEffect(() => {
    const popup = popupRef.current
    const item = popup?.querySelector<HTMLElement>('[data-active="true"]')
    if (!popupVisible || !popup || !item) return
    const list = popup.getBoundingClientRect()
    const box = item.getBoundingClientRect()
    if (box.top < list.top) popup.scrollTop -= list.top - box.top
    else if (box.bottom > list.bottom) popup.scrollTop += box.bottom - list.bottom
  }, [popupVisible, active, count])

  const close = () => {
    setOpen(false)
    setQuery(null)
  }
  const openAll = () => {
    if (creating) return
    setActive(options.findIndex((option) => option.value === value))
    setOpen(true)
  }
  const select = (next: string) => {
    close()
    if (next !== value) onChange(next)
  }
  const create = async () => {
    if (!onCreate) return
    setOpen(false) // the typed text stays visible until the result is known
    setCreating(true)
    try {
      const created = await onCreate(typed)
      if (created !== null) onChange(created)
    } finally {
      setCreating(false)
      setQuery(null)
    }
  }
  const choose = (index: number) => {
    if (index < shown.length) select(shown[index].value)
    else void create()
  }

  const type = (text: string) => {
    setQuery(text)
    setOpen(true)
    // A strict list preselects the best match for Enter; suggestions never replace typed text.
    setActive(allowCustom || !text.trim() ? -1 : 0)
    if (allowCustom) onChange(text)
  }

  const leave = () => {
    if (creating) return
    if (!allowCustom && query !== null) {
      // A fully typed label counts as picked and emptied text as cleared; anything else restores
      // the selection.
      const exact = options.find((option) => searchKey(option.label) === searchKey(typed))
      const next = typed ? exact : emptyOption
      if (next) return select(next.value)
    }
    close()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (creating) {
      if (event.key === 'Enter') event.preventDefault()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) openAll()
      else if (count) {
        const step = event.key === 'ArrowDown' ? 1 : -1
        setActive(active < 0 ? (step > 0 ? 0 : count - 1) : (active + step + count) % count)
      }
    } else if (event.key === 'Enter' && popupVisible) {
      if (active >= 0 && active < count) {
        event.preventDefault()
        choose(active)
      } else if (allowCustom) close()
      else event.preventDefault()
    } else if (event.key === 'Escape' && popupVisible) {
      // Closes the list only; the default action would close the surrounding dialog.
      event.preventDefault()
      event.stopPropagation()
      close()
    }
  }

  return (
    <div className="search-select">
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <input
        {...aria}
        ref={inputRef}
        id={id}
        type="text"
        className="search-select-input"
        role="combobox"
        aria-expanded={popupVisible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          popupVisible && active >= 0 && active < count ? optionId(active) : undefined
        }
        aria-busy={creating || undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder ?? emptyOption?.label}
        data-empty-choice={emptyOption ? true : undefined}
        required={required}
        maxLength={maxLength}
        readOnly={creating}
        value={allowCustom ? value : (query ?? selectedLabel)}
        onChange={(event) => type(event.target.value)}
        onClick={(event) => {
          if (open) return
          event.currentTarget.select()
          openAll()
        }}
        onKeyDown={onKeyDown}
        onBlur={leave}
      />
      {popupVisible ? (
        <div
          ref={popupRef}
          className="search-select-popup"
          popover="manual"
          // Keeps the focus, and so the list, while an option is pressed.
          onMouseDown={(event) => event.preventDefault()}
        >
          <ul id={listId} role="listbox" aria-label="Pilihan">
            {shown.map((option, index) => (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={option.value === value}
                data-active={index === active}
                data-empty={option.value === '' || undefined}
                onClick={() => choose(index)}
              >
                {option.label}
              </li>
            ))}
            {canCreate ? (
              <li
                id={optionId(shown.length)}
                role="option"
                aria-selected={false}
                data-active={active === shown.length}
                data-create
                onClick={() => choose(shown.length)}
              >
                {`+ Tambah “${typed}”`}
              </li>
            ) : null}
          </ul>
          {count ? null : (
            <p className="muted" role="status">
              Tidak ada yang cocok.
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
}
