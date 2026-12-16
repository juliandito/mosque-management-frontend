// Toast queue. Port of mosque-management-client/src/lib/toast.ts: timers live in
// <ToastItem>; this store holds the queue. Astro caps #toast-host at 3 children, oldest first.
import { create } from 'zustand'

export type TToastKind = 'success' | 'error' | 'info'

export interface IToast {
  id: number
  message: string
  /** `plain` is the Infaq section's bare toast: text only, removed after 3 s (doc quirk 3). */
  kind: TToastKind | 'plain'
  duration: number
  leaving: boolean
}

interface IToastStore {
  toasts: IToast[]
  show: (message: string, options?: { kind?: TToastKind; duration?: number }) => void
  showPlain: (message: string) => void
  dismiss: (id: number) => void
  remove: (id: number) => void
}

export const TOAST_MAX_VISIBLE = 3
export const TOAST_LEAVE_MS = 240
export const PLAIN_TOAST_MS = 3000
let nextId = 0

export const useToastStore = create<IToastStore>()((set, get) => {
  const push = (toast: Omit<IToast, 'id' | 'leaving'>) =>
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id: ++nextId, leaving: false }].slice(
        -TOAST_MAX_VISIBLE,
      ),
    }))
  return {
    toasts: [],
    show: (message, options = {}) => {
      if (!message.trim()) return
      const kind = options.kind ?? 'info'
      push({ message, kind, duration: options.duration ?? (kind === 'error' ? 8000 : 5000) })
    },
    showPlain: (message) => push({ message, kind: 'plain', duration: PLAIN_TOAST_MS }),
    dismiss: (id) => {
      const toast = get().toasts.find((item) => item.id === id)
      if (!toast || toast.leaving) return
      set((state) => ({
        toasts: state.toasts.map((item) => (item.id === id ? { ...item, leaving: true } : item)),
      }))
      window.setTimeout(() => get().remove(id), TOAST_LEAVE_MS)
    },
    remove: (id) => set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),
  }
})

/** Imperative entry point for stores and non-React code. */
export function showToast(
  message: string,
  options?: { kind?: TToastKind; duration?: number },
): void {
  useToastStore.getState().show(message, options)
}
