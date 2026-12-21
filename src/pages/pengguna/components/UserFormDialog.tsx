// Shell of the user forms: title, fields, error line and Batal/Simpan. `onSubmit` throws to
// keep the dialog open with a message.
import { useState, type FormEvent, type ReactNode } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { userErrorMessage } from '../utils/userForm'

interface IUserFormDialogProps {
  title: string
  submitLabel: string
  onClose: () => void
  onSubmit: (data: FormData) => Promise<void>
  children: ReactNode
}

/** Mount it to open it; unmounting discards everything typed, passwords included. */
export function UserFormDialog({
  title,
  submitLabel,
  onClose,
  onSubmit,
  children,
}: IUserFormDialogProps) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const data = new FormData(event.currentTarget)
    setSaving(true)
    setError('')
    try {
      await onSubmit(data)
    } catch (failure) {
      setError(userErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      id="user-dialog"
      aria-labelledby="user-dialog-title"
      open
      onClose={onClose}
      onCancel={(event) => {
        // Escape waits for the running save, so its failure is not lost.
        if (saving) event.preventDefault()
      }}
    >
      <form className="form-grid" noValidate onSubmit={(event) => void submit(event)}>
        <h2 id="user-dialog-title">{title}</h2>
        {children}
        <p id="user-dialog-error" role="alert">
          {error}
        </p>
        <div className="actions">
          <button type="button" disabled={saving} onClick={onClose}>
            Batal
          </button>
          <button className="primary" type="submit" disabled={saving}>
            {submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
