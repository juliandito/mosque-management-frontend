// Hash routing for the four portal views. Port of `route()` in Astro scripts/app.ts: every
// section stays mounted; the active one is hidden for two frames and then shown, so the CSS
// entry animation in global.css replays on each navigation.
import { useEffect, useState } from 'react'
import { DEFAULT_VIEW, isViewId, type TViewId } from '@/constants/ViewConstants'

function viewFromHash(): TViewId {
  const id = window.location.hash.slice(1)
  return isViewId(id) ? id : DEFAULT_VIEW
}

export function useHashView(): { view: TViewId; shown: TViewId | null } {
  const [view, setView] = useState<TViewId>(viewFromHash)
  const [shown, setShown] = useState<TViewId | null>(null)

  useEffect(() => {
    const onHashChange = () => {
      setView(viewFromHash())
      setShown(null)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (shown !== null) return
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setShown(view))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [view, shown])

  return { view, shown }
}
