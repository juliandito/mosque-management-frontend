// Tab bar of the settings dialog (ARIA tabs pattern: one tab stop, arrows/Home/End move).
import type { KeyboardEvent } from 'react'
import { SETTINGS_TABS, type TSettingsTab } from '@/constants/ResourceConstants'
import { ButtonIcon, type TButtonIcon } from './ButtonIcon'

const TAB_ICONS: Record<TSettingsTab, TButtonIcon> = {
  profile: 'mosque',
  time: 'clock',
  categories: 'tag',
}

export function SettingsTabs({
  active,
  onSelect,
}: {
  active: TSettingsTab
  onSelect: (tab: TSettingsTab) => void
}) {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = SETTINGS_TABS.length - 1
    const index = SETTINGS_TABS.findIndex((tab) => tab.id === active)
    let next: number
    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1
    else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    else return
    event.preventDefault()
    onSelect(SETTINGS_TABS[next].id)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div className="settings-tabs" role="tablist" aria-label="Bagian pengaturan" onKeyDown={move}>
      {SETTINGS_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`settings-tab-${tab.id}`}
          className="settings-tab"
          aria-selected={tab.id === active}
          aria-controls={`settings-panel-${tab.id}`}
          tabIndex={tab.id === active ? 0 : -1}
          onClick={() => onSelect(tab.id)}
        >
          <ButtonIcon icon={TAB_ICONS[tab.id]} />
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  )
}
