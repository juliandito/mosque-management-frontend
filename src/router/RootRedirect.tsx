import { Navigate, useLocation } from 'react-router-dom'
import { DEFAULT_VIEW, isViewId } from '@/constants/ViewConstants'

export function RootRedirect() {
  const { hash } = useLocation()
  const legacyView = hash.slice(1)
  const view = isViewId(legacyView) ? legacyView : DEFAULT_VIEW

  return <Navigate to={`/${view}`} replace />
}
