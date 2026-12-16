// Theme toggle. Port of the #theme-toggle handler in Astro scripts/app.ts, including the
// circular View Transition reveal from the button centre.
import { useCallback, type MouseEvent } from 'react'

export function useThemeToggle(): (event: MouseEvent<HTMLElement>) => void {
  return useCallback((event) => {
    const root = document.documentElement
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
    const apply = () => {
      root.dataset.theme = theme
      try {
        localStorage.setItem('theme', theme)
      } catch {
        /* Storage may be disabled. */
      }
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce) {
      apply()
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const transition = document.startViewTransition(apply)
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 500, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
        )
      })
      .catch(() => {
        /* View Transitions not supported or interrupted. */
      })
  }, [])
}
