// Header and the auth status line. Port of index.astro + `updateAuthControls` (scripts/app.ts).
import { useThemeToggle } from '@/hooks/useTheme'
import { useAuthStore } from '@/store/useAuthStore'
import { showToast } from '@/store/useToastStore'
import { DataStatusChip } from './DataStatusChip'
import { Link } from 'react-router-dom'

export function SiteHeader({ onLogin }: { onLogin: () => void }) {
  const toggleTheme = useThemeToggle()
  const status = useAuthStore((state) => state.status)
  const email = useAuthStore((state) => state.user?.email ?? '')
  const logout = useAuthStore((state) => state.logout)
  const signedIn = status === 'signed-in'

  const onLogout = async () => {
    try {
      await logout()
      if (useAuthStore.getState().status === 'signed-out') {
        showToast('Anda telah keluar.', { kind: 'success' })
      }
    } catch (error) {
      if (useAuthStore.getState().status === 'signed-out') {
        showToast(error instanceof Error ? error.message : 'Logout gagal.', { kind: 'error' })
      }
    }
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/dashboard">
        <img className="logo" src="/al-hakam-logo.jpg" alt="Logo Al-Hakam BPH Migas" />
        <span>
          <strong>Masjid Al-Hakam BPH Migas</strong>
          <small>Portal Informasi dan Transparansi Pengelolaan Masjid</small>
        </span>
      </Link>
      <div className="actions">
        <DataStatusChip />
        <button id="theme-toggle" aria-label="Ganti tema" title="Ganti tema" onClick={toggleTheme}>
          ◐
        </button>
        <button
          id="login-open"
          className="button s"
          hidden={status !== 'signed-out'}
          onClick={onLogin}
        >
          Masuk
        </button>
        <span id="auth-user" className="muted" hidden={!signedIn}>
          {email}
        </span>
        <button
          id="logout"
          className="button o s"
          hidden={!signedIn}
          onClick={() => void onLogout()}
        >
          Keluar
        </button>
      </div>
    </header>
  )
}

export function AuthStatus() {
  const status = useAuthStore((state) => state.status)
  const notice = useAuthStore((state) => state.notice)
  return (
    <p id="auth-status" className="muted" role="status" aria-live="polite">
      {notice || (status === 'signing-in' ? 'Memeriksa akun…' : '')}
    </p>
  )
}
