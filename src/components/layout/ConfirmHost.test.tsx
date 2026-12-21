import { StrictMode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { confirmAction, type IConfirmOptions } from '@/store/useConfirmStore'
import { ConfirmHost } from './ConfirmHost'

const question: IConfirmOptions = {
  title: 'Hapus kajian?',
  message: 'Tindakan ini tidak dapat dibatalkan.',
  confirmLabel: 'Hapus',
  tone: 'danger',
}

// jsdom has no showModal/close; like browsers, `close` is reported later as an event.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    setTimeout(() => this.dispatchEvent(new Event('close')))
  }
})

afterEach(cleanup)

function ask(options = question): Promise<boolean> {
  let answer!: Promise<boolean>
  act(() => {
    answer = confirmAction(options)
  })
  return answer
}

function mount() {
  return render(
    <StrictMode>
      <MemoryRouter>
        <ConfirmHost />
      </MemoryRouter>
    </StrictMode>,
  )
}

describe('confirmAction', () => {
  it('resolves true on the confirm button and closes', async () => {
    mount()
    const answer = ask()
    // StrictMode mounts the dialog twice; its late `close` event must not answer.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    const dialog = screen.getByRole('alertdialog', { name: 'Hapus kajian?' })
    expect(dialog).toHaveAccessibleDescription('Tindakan ini tidak dapat dibatalkan.')
    expect(dialog).toHaveAttribute('data-tone', 'danger')
    await userEvent.click(screen.getByRole('button', { name: 'Hapus' }))
    expect(await answer).toBe(true)
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('resolves false on cancel and when the host goes away', async () => {
    const view = mount()
    const cancelled = ask({ ...question, cancelLabel: 'Kembali' })
    await userEvent.click(screen.getByRole('button', { name: 'Kembali' }))
    expect(await cancelled).toBe(false)

    const abandoned = ask()
    view.unmount()
    expect(await abandoned).toBe(false)
  })

  it('a newer question cancels the older one and gets its own answer', async () => {
    mount()
    const first = ask()
    const second = ask({ ...question, title: 'Simpan?', confirmLabel: 'Simpan' })
    expect(await first).toBe(false)
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await second).toBe(true)
  })
})
