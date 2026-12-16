import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { DEFAULT_VIEW, isViewId, type TViewId } from '@/constants/ViewConstants'

function viewFromPath(pathname: string): TViewId {
  const id = pathname.split('/').filter(Boolean).at(0) ?? ''
  return isViewId(id) ? id : DEFAULT_VIEW
}

export function usePathView(): { view: TViewId; shown: TViewId | null } {
  const { pathname } = useLocation()
  const view = viewFromPath(pathname)
  const [shownState, setShownState] = useState<{ view: TViewId; shown: TViewId | null }>({
    view,
    shown: null,
  })
  const shown = shownState.view === view ? shownState.shown : null

  useEffect(() => {
    if (shown !== null) return
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setShownState({ view, shown: view }))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [view, shown])

  return { view, shown }
}
