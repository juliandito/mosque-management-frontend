import { VIEWS, type TViewId } from '@/constants/ViewConstants'

export function BottomNav({ view }: { view: TViewId }) {
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      <div>
        {VIEWS.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} aria-current={id === view ? 'page' : undefined}>
            <Icon />
            {label}
          </a>
        ))}
      </div>
    </nav>
  )
}
