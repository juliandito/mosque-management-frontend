import { useState } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SearchableSelect } from './SearchableSelect'

afterEach(cleanup)

const OPTIONS = [
  { value: '', label: 'Belum dijadwalkan' },
  { value: 'a', label: 'Abu Faiz' },
  { value: 'c', label: 'Cecep Nurohman' },
  { value: 'm', label: 'Ibn Mu’allim' },
]

// jsdom has no Popover API and hides [popover], so the list is queried with `hidden`; the browser
// specs check that it is really visible.
const option = (name: string) => screen.getByRole('option', { name, hidden: true })

type TProps = Partial<Parameters<typeof SearchableSelect>[0]>

function setup({ value: initial = 'a', ...props }: TProps = {}) {
  const onSubmit = vi.fn()
  const onChange = vi.fn()
  function Form() {
    const [value, setValue] = useState(initial)
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit(new FormData(event.currentTarget).get('khotib'))
        }}
      >
        <label htmlFor="k">Khotib</label>
        <SearchableSelect
          id="k"
          name="khotib"
          options={OPTIONS}
          {...props}
          value={value}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
        <button>Simpan</button>
      </form>
    )
  }
  render(<Form />)
  const labels = () =>
    screen.queryAllByRole('option', { hidden: true }).map((item) => item.textContent)
  return {
    user: userEvent.setup(),
    input: screen.getByRole('combobox'),
    onSubmit,
    onChange,
    labels,
  }
}

describe('SearchableSelect', () => {
  it('opens on every option, filters while typing and submits the value of the pick', async () => {
    const { user, input, onSubmit, labels } = setup()
    expect(input).toHaveValue('Abu Faiz')
    await user.click(input)
    expect(labels()).toHaveLength(4)
    expect(option('Abu Faiz')).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('muallim')
    expect(labels()).toEqual(['Ibn Mu’allim'])
    await user.click(option('Ibn Mu’allim'))
    expect(input).toHaveValue('Ibn Mu’allim')
    expect(labels()).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(onSubmit).toHaveBeenCalledWith('m')
  })

  it('selects with the keyboard; Enter does not submit while the list is open', async () => {
    const { user, input, onSubmit } = setup()
    await user.tab()
    expect(input).toHaveFocus()
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(input).toHaveAttribute('aria-activedescendant', 'k-option-2')
    await user.keyboard('{Enter}')
    expect(input).toHaveValue('Cecep Nurohman')
    expect(onSubmit).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledWith('c')
  })

  it('restores the selection when the typed text is not an option', async () => {
    const { user, input, onChange } = setup()
    await user.click(input)
    await user.keyboard('zzz')
    expect(screen.getByRole('status', { hidden: true })).toHaveTextContent('Tidak ada yang cocok.')
    await user.keyboard('{Enter}')
    await user.tab()
    expect(input).toHaveValue('Abu Faiz')
    await user.click(input)
    await user.keyboard('cec{Escape}')
    expect(input).toHaveValue('Abu Faiz')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('accepts a fully typed label and clears on emptied text', async () => {
    const { user, input, onChange } = setup()
    await user.click(input)
    await user.keyboard('cecep nurohman')
    await user.tab()
    expect(onChange).toHaveBeenLastCalledWith('c')
    await user.clear(input)
    await user.tab()
    expect(onChange).toHaveBeenLastCalledWith('')
    expect(input).toHaveAttribute('placeholder', 'Belum dijadwalkan')
  })

  it('cannot be emptied without an empty option', async () => {
    const { user, input, onChange } = setup({ options: OPTIONS.slice(1), required: true })
    expect(input).toBeRequired()
    await user.clear(input)
    await user.tab()
    expect(input).toHaveValue('Abu Faiz')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps any text with allowCustom, and Enter does not swap it for a suggestion', async () => {
    const { user, input, onSubmit, labels } = setup({ allowCustom: true, value: '' })
    await user.click(input)
    await user.keyboard('Cecep')
    expect(labels()).toEqual(['Cecep Nurohman'])
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenLastCalledWith('Cecep')
    await user.keyboard(' Baru')
    expect(labels()).toEqual([])
    await user.tab()
    expect(input).toHaveValue('Cecep Baru')
  })

  it('offers to add an unknown name and selects what was added', async () => {
    const onCreate = vi.fn((text: string) => Promise.resolve(text === 'Gagal' ? null : 'c'))
    const { user, input, labels } = setup({ onCreate })
    await user.click(input)
    await user.keyboard('ABU FAIZ')
    expect(labels()).toEqual(['Abu Faiz'])
    await user.clear(input)
    await user.keyboard('Gagal{Enter}')
    expect(onCreate).toHaveBeenLastCalledWith('Gagal')
    expect(input).toHaveValue('Abu Faiz')
    await user.clear(input)
    await user.keyboard(' Baru ')
    await user.click(option('+ Tambah “Baru”'))
    expect(onCreate).toHaveBeenLastCalledWith('Baru')
    expect(input).toHaveValue('Cecep Nurohman')
  })
})
