// #login-dialog. Port of the login form handler in Astro scripts/app.ts.
import { useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { useAuthStore } from '@/store/useAuthStore'

export function LoginDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const login = useAuthStore((state) => state.login)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setSubmitting(true)
    try {
      await login(String(data.get('email')), String(data.get('password')))
      form.reset()
      setMessage('')
      onClose()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Login gagal.')
    } finally {
      const password = form.elements.namedItem('password')
      if (password instanceof HTMLInputElement) password.value = ''
      setSubmitting(false)
    }
  }

  return (
    <Dialog id="login-dialog" aria-labelledby="login-title" open={open} onClose={onClose}>
      <form id="login-form" className="form-grid" onSubmit={(event) => void onSubmit(event)}>
        <h2 id="login-title">Selamat datang</h2>
        <p className="muted">
          Masuk dengan akun pengurus DKM untuk mengelola informasi dan laporan masjid.
        </p>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Kata sandi
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <p id="login-status" role="status">
          {message}
        </p>
        <div className="actions">
          <button type="button" onClick={onClose}>
            Tutup
          </button>
          <button className="primary" type="submit" disabled={submitting}>
            Masuk
          </button>
        </div>
      </form>
    </Dialog>
  )
}
