import { Link } from 'react-router-dom'
import { VIEWS, type TViewId } from '@/constants/ViewConstants'

export function BottomNav({ view }: { view: TViewId }) {
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      <div>
        {VIEWS.map(({ id, label, Icon }) => (
          <Link key={id} to={`/${id}`} aria-current={id === view ? 'page' : undefined}>
            <Icon />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
