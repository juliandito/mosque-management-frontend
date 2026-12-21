// Renders the question of `confirmAction()` (store/useConfirmStore.ts). Mounted once.
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Dialog } from '@/components/ui/Dialog'
import { useAuthStore } from '@/store/useAuthStore'
import { answerConfirm, useConfirmStore } from '@/store/useConfirmStore'

export function ConfirmHost() {
  const request = useConfirmStore((state) => state.request)
  const status = useAuthStore((state) => state.status)
  const { pathname } = useLocation()

  // A question never outlives the page or the session it was asked in.
  useEffect(() => () => answerConfirm(false), [status, pathname])

  if (!request) return null
  const { id, title, message, confirmLabel, cancelLabel = 'Batal', tone = 'default' } = request
  return (
    <Dialog
      key={id}
      id="confirm-dialog"
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      data-tone={tone}
      open
      onClose={() => answerConfirm(false, id)}
    >
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-message">{message}</p>
      <div className="actions">
        {/* First, so the browser focuses it: Enter on a fresh question changes nothing. */}
        <button type="button" onClick={() => answerConfirm(false, id)}>
          {cancelLabel}
        </button>
        <button type="button" className="primary" onClick={() => answerConfirm(true, id)}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
