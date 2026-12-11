import { Navigate, createBrowserRouter } from 'react-router-dom'
import { VIEWS } from '@/constants/ViewConstants'
import { PortalLayout } from '@/layouts/PortalLayout'
import { RootRedirect } from './RootRedirect'

export const router = createBrowserRouter([
  { path: '/', element: <RootRedirect /> },
  ...VIEWS.map(({ id }) => ({ path: `/${id}`, element: <PortalLayout /> })),
  { path: '*', element: <Navigate to="/dashboard" replace /> },
])
