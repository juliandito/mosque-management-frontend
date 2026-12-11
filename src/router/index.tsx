// One route: the portal. Views are selected by the URL hash (see useHashView), not by path,
// so Astro links like `/#keuangan` keep working.
import { Navigate, createBrowserRouter } from 'react-router-dom'
import { PortalLayout } from '@/layouts/PortalLayout'

export const router = createBrowserRouter([
  { path: '/', element: <PortalLayout /> },
  { path: '*', element: <Navigate to="/" replace /> },
])
