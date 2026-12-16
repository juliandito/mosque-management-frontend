// #toast-host and its toasts. Same DOM as Astro lib/toast.ts builds imperatively.
import { useEffect, useRef } from 'react'
import { useToastStore, type IToast } from '@/store/useToastStore'

const icons = {
  success: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  error: <path d="m7 7 10 10M17 7 7 17" />,
  info: <path d="M12 10v6M12 7.5h.01" />,
}

function ToastItem({ toast }: { toast: IToast }) {
  const dismiss = useToastStore((state) => state.dismiss)
  const remove = useToastStore((state) => state.remove)
  const timer = useRef(0)

  useEffect(() => {
    if (toast.kind === 'plain') {
      const id = window.setTimeout(() => remove(toast.id), toast.duration)
      return () => window.clearTimeout(id)
    }
    timer.current = window.setTimeout(() => dismiss(toast.id), toast.duration)
    return () => window.clearTimeout(timer.current)
  }, [toast.id, toast.kind, toast.duration, dismiss, remove])

  if (toast.kind === 'plain') return <div className="toast">{toast.message}</div>

  return (
    <div
      className={`toast toast-${toast.kind}${toast.leaving ? ' toast-leaving' : ''}`}
      role={toast.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => window.clearTimeout(timer.current)}
      onMouseLeave={() => {
        if (toast.leaving) return
        timer.current = window.setTimeout(() => dismiss(toast.id), 1500)
      }}
    >
      <span className="toast-icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {icons[toast.kind]}
        </svg>
      </span>
      <p className="toast-message">{toast.message}</p>
      <button
        type="button"
        className="toast-close"
        aria-label="Tutup notifikasi"
        onClick={() => dismiss(toast.id)}
      >
        ×
      </button>
    </div>
  )
}

export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts)
  return (
    <div id="toast-host" className="toast-host" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  )
}
