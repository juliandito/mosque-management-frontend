// Management session state. Visibility of manager controls is a port of
// `syncManagementControls` (Astro scripts/app.ts) and `refreshPermissions` (management.ts).
// The editor/settings flows plug in through `trigger` (P9); dialog modes are registered there.
import { create } from 'zustand'
import type { IResource, TSettingsTab } from '@/constants/ResourceConstants'
import type { TEffectivePermissions } from '@/interfaces/auth.interfaces'
import type {
  ICategory,
  IRegisteredKhotib,
  ISettings,
  ITransactionImportResult,
  TItemId,
} from '@/interfaces/portal.interfaces'

/** Values of `data-management-action` used in the markup. */
export type TManagementAction =
  | 'create'
  | 'edit'
  | 'update'
  | 'delete'
  | 'import'
  | 'settings'
  | 'edit-current-verse'
  | 'edit-khotib-date'
  | 'manage-khotibs'

export interface IManagementTrigger {
  action: TManagementAction
  collection?: string
  id?: TItemId
  date?: string
}

/** Shared management dialog modes. To add one: extend this union and render its component
 * in ManagementSection. */
export type TDialogMode = 'editor' | 'settings' | 'khotibs' | 'import'

/** Modes that list items and open the editor on top of themselves. */
export type TListMode = Extract<TDialogMode, 'settings' | 'khotibs'>

export interface IEditorState {
  resource: IResource
  values: Record<string, unknown>
  itemId: TItemId | null
  editing: Record<string, unknown> | null
  transactionCategories: ICategory[]
  /** Registered khotibs, for the Friday schedule. */
  khotibNames: string[]
  /** Suggestions for a kajian speaker. */
  speakerNames: string[]
  /** Delete button shown (item exists and the session may delete in this collection). */
  deleteVisible: boolean
  /** The list it was opened from: "Batal" and a successful write go back there. */
  returnTo: TListMode | null
  /** Bumped on every render of the form, so uncontrolled inputs start from `values`. */
  renderId: number
}

export interface ISettingsState {
  settings: ISettings
  categories: ICategory[]
  canEdit: boolean[]
  canDelete: boolean[]
  renderId: number
  /** Dialog body scroll position to restore after the render (kept when re-rendering open). */
  scroll: number
  /** Unsaved inputs to put back after a re-render (reconcile keeps the user's draft). */
  draft: ISettingsDraft | null
}

/** "Kelola Khotib" view. */
export interface IKhotibsState {
  items: IRegisteredKhotib[]
  renderId: number
  /** Dialog body scroll position to restore after the render. */
  scroll: number
}

/** Excel import view (Astro openImport). The workbook is parsed by the backend (doc §8). */
export interface IImportState {
  /** Bumped when the dialog opens, so the file input starts empty. */
  renderId: number
  /** Last validation (dry run) of the selected file; null = not validated yet. */
  result: ITransactionImportResult | null
  includeDuplicates: boolean
  /** `#management-import-error` lines ("Baris N: …" per invalid row). */
  errors: string[]
  /** `#management-import-preview` text. */
  preview: string
  saveDisabled: boolean
  reconcileVisible: boolean
}

export interface ISettingsDraft {
  fields: [string, string][]
  categories: [string, boolean][]
}

interface IManagementStore {
  allowed: boolean
  permissions: TEffectivePermissions | null
  /** Opens the matching management flow; set by the management controller. */
  trigger: (request: IManagementTrigger) => void
  open: boolean
  /** `.is-settings` wide dialog: set by the settings view, cleared when the dialog closes. */
  wide: boolean
  mode: TDialogMode
  /** `#management-dialog-title` text, set by the view that rendered last. */
  title: string
  editor: IEditorState | null
  settings: ISettingsState | null
  khotibs: IKhotibsState | null
  importView: IImportState | null
  /** Settings host shows the loading line (Astro emptied the host while it reloaded). */
  settingsLoading: boolean
  status: { text: string; isError: boolean }
  editorError: string
  reconcileVisible: boolean
  saveDisabled: boolean
  /** Selected settings tab. Kept here because SettingsView remounts on every render. */
  settingsTab: TSettingsTab
  /** Error line in the footer of the open list (settings or khotibs). */
  viewMessage: string
  /** Success line in that footer (the status toast is behind the open dialog). */
  viewNotice: string
  settingsSubmitDisabled: boolean
}

export const useManagementStore = create<IManagementStore>()(() => ({
  allowed: false,
  permissions: null,
  trigger: () => undefined,
  open: false,
  wide: false,
  mode: 'editor',
  title: '',
  editor: null,
  settings: null,
  khotibs: null,
  importView: null,
  settingsLoading: false,
  status: { text: '', isError: false },
  editorError: '',
  reconcileVisible: false,
  saveDisabled: false,
  settingsTab: 'profile',
  viewMessage: '',
  viewNotice: '',
  settingsSubmitDisabled: false,
}))

/** Port of the per-element rule in `syncManagementControls`: true = control is shown. */
export function controlVisible(
  state: Pick<IManagementStore, 'allowed' | 'permissions'>,
  collection: string | undefined,
  rawAction: TManagementAction,
): boolean {
  if (!state.allowed) return false
  if (!collection) return true
  const action =
    rawAction === 'settings' ||
    rawAction === 'edit' ||
    rawAction === 'edit-current-verse' ||
    rawAction === 'edit-khotib-date' ||
    rawAction === 'manage-khotibs'
      ? 'update'
      : rawAction
  const permissionAction = rawAction === 'import' ? 'create' : action
  const level = state.permissions?.[collection]?.[permissionAction as 'create']?.access
  if (rawAction === 'settings') {
    const settings = state.permissions?.app_settings?.update?.access
    const categories = state.permissions?.categories?.update?.access
    return Boolean((settings && settings !== 'none') || (categories && categories !== 'none'))
  }
  return level !== undefined && level !== 'none'
}

export function useControlVisible(
  collection: string | undefined,
  action: TManagementAction,
): boolean {
  return useManagementStore((state) => controlVisible(state, collection, action))
}
