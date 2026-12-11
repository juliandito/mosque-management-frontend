import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/router'
import { useAuthStore } from '@/store/useAuthStore'
import { startPortalSessionSync, usePortalStore } from '@/store/usePortalStore'

export function App() {
  useEffect(() => {
    const stopPortal = startPortalSessionSync()
    void usePortalStore
      .getState()
      .refresh()
      .catch(() => undefined)
    void useAuthStore
      .getState()
      .restore()
      .catch(() => undefined)
    return () => {
      stopPortal()
    }
  }, [])

  return <RouterProvider router={router} />
}
