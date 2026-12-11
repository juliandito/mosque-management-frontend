// Page skeleton: same element order, ids and classes as Astro index.astro <body>.
import { useState } from 'react'
import { AuthStatus, SiteHeader } from '@/components/layout/SiteHeader'
import { BottomNav } from '@/components/layout/BottomNav'
import { LoginDialog } from '@/components/layout/LoginDialog'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { ToastHost } from '@/components/layout/ToastHost'
import { VIEWS } from '@/constants/ViewConstants'
import { useHashView } from '@/hooks/useHashView'
import { ManagementSection } from '@/pages/management/ManagementSection'
import { useAuthStore } from '@/store/useAuthStore'

export function PortalLayout() {
  const { view, shown } = useHashView()
  const [loginOpen, setLoginOpen] = useState(false)
  const signedIn = useAuthStore((state) => state.status === 'signed-in')

  // Astro closes the login dialog on every signed-out auth change, which also fires on submit
  // ('signing-in') and hides a failed login's error. Here it closes only when a session ends.
  const [wasSignedIn, setWasSignedIn] = useState(signedIn)
  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn)
    if (!signedIn) setLoginOpen(false)
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>
      <SiteHeader onLogin={() => setLoginOpen(true)} />
      <AuthStatus />
      <ToastHost />
      <main id="main">
        {VIEWS.map(({ id, Component }) => (
          <Component key={id} hidden={shown !== id} />
        ))}
      </main>
      <ManagementSection />
      <SiteFooter />
      <BottomNav view={view} />
      <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  )
}
