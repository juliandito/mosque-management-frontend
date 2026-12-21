import { Link } from 'react-router-dom'
import { VIEWS, canOpenView, type TViewId } from '@/constants/ViewConstants'
import { useAuthStore } from '@/store/useAuthStore'

export function BottomNav({ view }: { view: TViewId }) {
  const isAdmin = useAuthStore((state) => state.isAdmin)
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      <div>
        {VIEWS.filter((item) => canOpenView(item, isAdmin)).map(({ id, label, Icon }) => (
          <Link key={id} to={`/${id}`} aria-current={id === view ? 'page' : undefined}>
            <Icon />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
