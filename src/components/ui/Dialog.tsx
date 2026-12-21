// Native <dialog> driven by an `open` prop (showModal/close), so the browser keeps the
// top layer, focus trap, ::backdrop and Escape handling exactly as in the Astro app.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type DialogHTMLAttributes,
  type ReactNode,
} from 'react'

interface IDialogProps extends Omit<DialogHTMLAttributes<HTMLDialogElement>, 'open'> {
  open: boolean
  /** Called when the browser closes the dialog itself (Escape, form method=dialog). */
  onClose: () => void
  children: ReactNode
}

export function Dialog({ open, onClose, children, ...props }: IDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  // Removed while open: close first, so the browser gives focus back to the opener.
  useLayoutEffect(() => {
    const dialog = ref.current
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={() => {
        // The event arrives late: ignore it if the dialog was opened again meanwhile.
        if (!ref.current?.open) onClose()
      }}
      {...props}
    >
      {children}
    </dialog>
  )
}
