// The confirmation modal, asked for from anywhere (components, stores, controllers):
//
//   if (!(await confirmAction({ title: 'Hapus kajian?', message: '…', confirmLabel: 'Hapus',
//     tone: 'danger' }))) return
//
// <ConfirmHost> (PortalLayout) renders it, on top of any dialog that is already open.
import { create } from 'zustand'

export interface IConfirmOptions {
  /** The question, e.g. "Hapus pengguna?". */
  title: string
  /** What it applies to and what happens. */
  message: string
  /** The action itself ("Hapus"), not "Ya" or "OK". */
  confirmLabel: string
  cancelLabel?: string
  /** `danger` for anything that destroys data or cuts off access. */
  tone?: 'default' | 'danger'
}

interface IConfirmRequest extends IConfirmOptions {
  id: number
  resolve: (confirmed: boolean) => void
}

interface IConfirmStore {
  request: IConfirmRequest | null
}

export const useConfirmStore = create<IConfirmStore>()(() => ({ request: null }))

let nextId = 0

/** Answers the open question. With an `id`, only if it is still that one. */
export function answerConfirm(confirmed: boolean, id?: number): void {
  const { request } = useConfirmStore.getState()
  if (!request || (id !== undefined && request.id !== id)) return
  useConfirmStore.setState({ request: null })
  request.resolve(confirmed)
}

/**
 * Asks for confirmation. Resolves true only when the confirm button is pressed; Escape,
 * "Batal", signing out, leaving the page and a newer question all resolve false.
 */
export function confirmAction(options: IConfirmOptions): Promise<boolean> {
  answerConfirm(false)
  return new Promise((resolve) => {
    useConfirmStore.setState({ request: { ...options, id: ++nextId, resolve } })
  })
}
