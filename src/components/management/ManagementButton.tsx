// A manager-only control: keeps the Astro `data-management-*` attributes (Playwright and the
// parity harness select on them), is hidden until the session may perform the action, and
// hands the click to the management module.
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { TItemId } from '@/interfaces/portal.interfaces'
import {
  useControlVisible,
  useManagementStore,
  type TManagementAction,
} from '@/store/useManagementStore'

interface IManagementButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'hidden'> {
  action: TManagementAction
  collection?: string
  itemId?: TItemId
  date?: string
  /** Hide regardless of permissions (e.g. a feature flag is off). */
  forceHidden?: boolean
  children: ReactNode
}

export function ManagementButton({
  action,
  collection,
  itemId,
  date,
  forceHidden = false,
  children,
  onClick,
  ...props
}: IManagementButtonProps) {
  const visible = useControlVisible(collection, action)
  return (
    <button
      type="button"
      {...props}
      data-management-action={action}
      data-management-collection={collection}
      data-management-id={itemId === undefined ? undefined : String(itemId)}
      data-management-date={date}
      hidden={forceHidden || !visible}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) {
          useManagementStore.getState().trigger({ action, collection, id: itemId, date })
        }
      }}
    >
      {children}
    </button>
  )
}
