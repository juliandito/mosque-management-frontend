// Management flows. Port of Astro scripts/management.ts (openCreate, openEdit, removeItem,
// submitForm, renderSettings, saveSettings, openImport, reconcile, refreshPermissions).
// The Excel import uploads the workbook to the Go backend instead of parsing it here
// (migration doc §8). DOM building is
// replaced by store updates that ManagementSection renders; the order of permission checks,
// requests, messages and the "unknown outcome" handling is unchanged.
import { resourceFor, settingsTabOf, type IResource } from '@/constants/ResourceConstants'
import type { TPermissionAction } from '@/interfaces/auth.interfaces'
import type {
  ICategory,
  IRegisteredKhotib,
  ISettings,
  ITransactionImportResult,
  TItemId,
} from '@/interfaces/portal.interfaces'
import {
  getItemPermissions,
  getSessionGeneration,
  isApiError,
  isSignedIn,
  isUnknownMutationOutcome,
  subscribe,
} from '@/services/auth.service'
import {
  createItem,
  deleteItem,
  listAllItems,
  readItem,
  updateItem,
} from '@/services/items.service'
import { khotibNameKey, listKhotibs } from '@/services/khotibs.service'
import {
  clearPermissionCache,
  currentPermissions,
  hasManagementAccess,
  requirePermission,
} from '@/services/permissions.service'
import { readSettings, updateSettings } from '@/services/settings.service'
import { uploadTransactionImport } from '@/services/transaction-import.service'
import {
  useManagementStore,
  type IImportState,
  type IManagementTrigger,
  type ISettingsDraft,
  type TListMode,
} from '@/store/useManagementStore'
import { usePortalStore } from '@/store/usePortalStore'
import { inspectMutation, type IPendingMutation } from './utils/inspectMutation'
import { khotibUsage, speakerSuggestions } from './utils/khotibs'
import {
  changedExclusions,
  changedSettings,
  SettingsFieldError,
  toCategory,
  type ICategoryChange,
} from './utils/settings'
import { validateForm } from './utils/validateForm'

type Row = Record<string, unknown>

let writing = false
let needsReconcile = false
let pendingMutation: IPendingMutation | null = null
let requestSequence = 0
let renderId = 0
let sessionGeneration = -1
// The list shown in the dialog, null while an editor or the import is.
let activeList: TListMode | null = null
// Its scroll position while an editor opened from there is shown.
let listScroll = 0
// Baselines the settings save compares against (Astro currentSettings/currentCategories).
let currentSettings: ISettings | null = null
let currentCategories: ICategory[] = []
// An import commit whose outcome is unknown (timeout, 5xx): the file and how many new rows
// it had, so a dry run can tell whether the all-or-nothing insert happened.
let pendingImport: { file: File; expectedNew: number } | null = null
let importing = false

const store = useManagementStore
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba kembali.'

export function setStatus(text: string, isError = false): void {
  store.setState({ status: { text, isError } })
}

/** Error toast, repeated in the footer of the open list (the dialog covers the toast). */
function reportError(text: string): void {
  setStatus(text, true)
  if (activeList) store.setState({ viewMessage: text, viewNotice: '' })
}

function closeDialog(): void {
  store.setState({ open: false, wide: false })
}

function access(collection: string, action: TPermissionAction): 'none' | 'partial' | 'full' {
  return store.getState().permissions?.[collection]?.[action]?.access ?? 'none'
}

async function itemAllowed(
  collection: string,
  action: TPermissionAction,
  id: TItemId,
): Promise<boolean> {
  const level = access(collection, action)
  if (level === 'none') return false
  if (level === 'full') return true
  const permissions = await getItemPermissions(collection, id)
  const value = permissions[collection]?.[action]?.access
  return value !== undefined && value !== 'none'
}

function itemId(value: Row): TItemId {
  if ((typeof value.id !== 'string' && typeof value.id !== 'number') || !String(value.id).trim()) {
    throw new Error('ID item tidak valid.')
  }
  return value.id
}

function row(value: unknown): Row {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Data tidak valid.')
  return value as Row
}

async function refreshPortal(): Promise<void> {
  await usePortalStore.getState().refresh()
}

// ---------------------------------------------------------------------------
// Editor (create / edit / delete)
// ---------------------------------------------------------------------------

async function loadTransactionCategories(): Promise<ICategory[]> {
  await requirePermission('categories', 'read')
  return (await listAllItems<Row>('categories', { authenticated: true, sort: 'sort,id' })).map(
    toCategory,
  )
}

async function loadKhotibs(): Promise<IRegisteredKhotib[]> {
  await requirePermission('khotibs', 'read')
  return listKhotibs()
}

/** Suggestions only: without the khotib list the form still works. */
async function loadSpeakerNames(): Promise<string[]> {
  const khotibs = await loadKhotibs().catch(() => [])
  return speakerSuggestions(usePortalStore.getState().state.kajian, khotibs)
}

/** Astro showed the editor view (and hid the settings host) before loading the form's lists. */
function showEditorView(): void {
  activeList = null
  store.setState({ mode: 'editor' })
}

async function renderForm(
  resource: IResource,
  values: Row,
  itemIdValue: TItemId | null,
  editing: Row | null,
) {
  const { open, mode } = store.getState()
  const returnTo = open && (mode === 'settings' || mode === 'khotibs') ? mode : null
  if (returnTo) listScroll = dialogBody()?.scrollTop ?? 0
  showEditorView()
  const transactionCategories =
    resource.collection === 'transactions' ? await loadTransactionCategories() : []
  const khotibNames =
    resource.collection === 'khotib_schedules'
      ? (await loadKhotibs()).map((khotib) => khotib.name)
      : []
  const speakerNames = resource.collection === 'kajian_schedules' ? await loadSpeakerNames() : []
  store.setState({
    mode: 'editor',
    title: `${values.id ? 'Ubah' : 'Tambah'} ${resource.title}`,
    editor: {
      resource,
      values,
      itemId: itemIdValue,
      editing,
      transactionCategories,
      khotibNames,
      speakerNames,
      deleteVisible: Boolean(values.id) && access(resource.collection, 'delete') !== 'none',
      returnTo,
      renderId: ++renderId,
    },
    editorError: '',
    reconcileVisible: false,
    open: true,
  })
}

export async function openCreate(resource: IResource, initialValues: Row = {}): Promise<void> {
  if (writing || needsReconcile) return
  try {
    await requirePermission(resource.collection, 'create', {
      fields: resource.fields.map((field) => field.key),
    })
    await renderForm(resource, initialValues, null, null)
  } catch (error) {
    reportError(errorMessage(error))
  }
}

export async function openEdit(resource: IResource, id: TItemId): Promise<void> {
  if (writing || needsReconcile) return
  const generation = getSessionGeneration()
  try {
    await requirePermission(resource.collection, 'read', { itemId: id })
    await requirePermission(resource.collection, 'update', {
      itemId: id,
      fields: resource.fields.map((field) => field.key),
    })
    const detail = row(await readItem(resource.collection, id, true))
    if (!isSignedIn() || generation !== getSessionGeneration()) {
      throw new Error('Sesi berubah. Muat ulang data sebelum melanjutkan.')
    }
    await renderForm(resource, detail, id, detail)
  } catch (error) {
    reportError(errorMessage(error))
  }
}

/** "Batal" in an editor opened from a list. The list is still mounted (hidden), so it is shown
 * again without reloading and unsaved settings inputs are kept. */
export function returnToList(): void {
  const { settings, khotibs, editor } = store.getState()
  if (writing) return
  if (editor?.returnTo === 'khotibs' && khotibs) {
    activeList = 'khotibs'
    store.setState({
      mode: 'khotibs',
      title: 'Kelola Khotib',
      khotibs: { ...khotibs, scroll: listScroll },
    })
  } else if (settings) {
    activeList = 'settings'
    store.setState({
      mode: 'settings',
      title: 'Pengaturan',
      settings: { ...settings, scroll: listScroll },
    })
  }
}

/** Reloads the list a write started from. Returns the failure, if any. */
async function reloadList(list: TListMode, draft: ISettingsDraft | null): Promise<string> {
  try {
    await (list === 'settings' ? renderSettings(draft) : renderKhotibs())
    return ''
  } catch (error) {
    closeDialog()
    return ` ${list === 'settings' ? 'Pengaturan' : 'Daftar khotib'} gagal dimuat ulang: ${errorMessage(error)}`
  }
}

/** After a successful create, edit or delete: back to the list it started from, else close. */
async function finishWrite(
  done: string,
  returnTo: TListMode | null,
  id: TItemId | null,
): Promise<void> {
  const list = store.getState().open ? returnTo : null
  const draft = list === 'settings' ? captureSettingsDraft(id) : null
  if (!list) closeDialog()
  setStatus(`${done}.`)
  const reloadFailure = list ? await reloadList(list, draft) : ''
  let failure = ''
  try {
    await refreshPortal()
  } catch (error) {
    failure = `, tetapi data portal gagal diperbarui: ${errorMessage(error)}`
  }
  if (failure || reloadFailure) reportError(`${done}${failure}.${reloadFailure}`)
  else {
    setStatus(`${done}.`)
    if (list) store.setState({ viewNotice: `${done}.` })
  }
}

/** Creates a khotib and returns the stored name. A name that turns out to exist already (409) or
 * a write whose outcome is unknown is settled by reading the list again. */
async function createKhotib(name: string): Promise<string> {
  await requirePermission('khotibs', 'create', { fields: ['name'] })
  try {
    await createItem('khotibs', { name })
    return name
  } catch (error) {
    const conflict = isApiError(error) && error.status === 409
    if (!conflict && !isUnknownMutationOutcome(error)) throw error
    const stored = (await loadKhotibs()).find(
      (khotib) => khotibNameKey(khotib.name) === khotibNameKey(name),
    )
    if (!stored) throw error
    return stored.name
  }
}

/** "+ Tambah" in the schedule form: registers a khotib and adds it to the open form's options,
 * leaving the other inputs alone. Returns the name to select, or null when it failed. */
export async function registerKhotib(name: string): Promise<string | null> {
  if (writing || needsReconcile) return null
  writing = true
  store.setState({ saveDisabled: true, editorError: '' })
  try {
    const stored = await createKhotib(name)
    const { editor } = store.getState()
    if (editor && !editor.khotibNames.includes(stored)) {
      const khotibNames = [...editor.khotibNames, stored].sort((a, b) => a.localeCompare(b, 'id'))
      store.setState({ editor: { ...editor, khotibNames } })
    }
    return stored
  } catch (error) {
    store.setState({
      editorError: `Khotib “${name}” belum dapat ditambahkan: ${errorMessage(error)}`,
    })
    return null
  } finally {
    writing = false
    store.setState({ saveDisabled: needsReconcile })
  }
}

async function categoryUsage(name: string): Promise<number> {
  await requirePermission('transactions', 'read')
  const records = await listAllItems<Row>('transactions', {
    authenticated: true,
    sort: 'id',
    filter: { category: { _eq: name } },
  })
  return records.length
}

function deleteQuestion(resource: IResource, item: Row): string {
  if (resource.collection === 'khotibs') {
    const name = String(item.name ?? '')
    const usage = khotibUsage(usePortalStore.getState().state.khotib, name)
    const kept = usage ? ` ${usage} jadwal yang memakai nama ini tidak berubah.` : ''
    return `Hapus khotib “${name}” dari daftar?${kept} Tindakan ini tidak dapat dibatalkan.`
  }
  return `Hapus ${resource.title.toLocaleLowerCase('id')} ini? Tindakan ini tidak dapat dibatalkan.`
}

export async function removeItem(resource: IResource, item: Row): Promise<void> {
  if (writing || needsReconcile) return
  let mutationStarted = false
  const { mode, editor } = store.getState()
  const returnTo =
    mode === 'settings' || mode === 'khotibs'
      ? mode
      : mode === 'editor'
        ? (editor?.returnTo ?? null)
        : null
  store.setState({ viewMessage: '', viewNotice: '' })
  try {
    const id = itemId(item)
    await requirePermission(resource.collection, 'delete', { itemId: id })
    if (!window.confirm(deleteQuestion(resource, item))) return
    if (resource.collection === 'categories') {
      const name = String(item.name ?? '')
      const usage = await categoryUsage(name)
      if (usage > 0)
        throw new Error(
          `Kategori “${name}” masih digunakan oleh ${usage} transaksi; penghapusan diblokir.`,
        )
    }
    writing = true
    mutationStarted = true
    pendingMutation = { action: 'delete', collection: resource.collection, id }
    await deleteItem(resource.collection, id)
    pendingMutation = null
    await finishWrite(`${resource.title} berhasil dihapus`, returnTo, id)
  } catch (error) {
    if (mutationStarted && isUnknownMutationOutcome(error)) {
      needsReconcile = true
      store.setState({ reconcileVisible: true })
    } else if (mutationStarted) pendingMutation = null
    reportError(
      errorMessage(error) + (needsReconcile ? ' Muat ulang data sebelum mencoba kembali.' : ''),
    )
  } finally {
    writing = false
  }
}

export async function submitEditor(read: (key: string) => string): Promise<void> {
  const editor = store.getState().editor
  if (writing || needsReconcile || activeList || !editor) return
  const { resource, itemId: activeItemId, editing } = editor
  writing = true
  let mutationStarted = false
  store.setState({ saveDisabled: true, editorError: '' })
  try {
    const payload = validateForm(resource, read, {
      transactionCategories: editor.transactionCategories,
      editing,
    })
    if (resource.collection === 'categories' && editing && payload.name !== editing.name) {
      const usage = await categoryUsage(String(editing.name ?? ''))
      if (usage > 0) {
        throw new Error(
          `Kategori masih digunakan oleh ${usage} transaksi. Ubah nama diblokir agar riwayat tidak terputus.`,
        )
      }
    }
    const generation = getSessionGeneration()
    if (activeItemId === null) {
      await requirePermission(resource.collection, 'create', { fields: Object.keys(payload) })
      mutationStarted = true
      pendingMutation = { action: 'create', collection: resource.collection, payload }
      await createItem(resource.collection, payload)
    } else {
      await requirePermission(resource.collection, 'update', {
        itemId: activeItemId,
        fields: Object.keys(payload),
      })
      mutationStarted = true
      pendingMutation = {
        action: 'update',
        collection: resource.collection,
        id: activeItemId,
        payload,
        original: editing ?? undefined,
      }
      await updateItem(resource.collection, activeItemId, payload)
    }
    pendingMutation = null
    if (!isSignedIn() || generation !== getSessionGeneration()) {
      throw new Error(
        'Sesi berubah setelah perubahan dikirim. Muat ulang data untuk memastikan hasilnya.',
      )
    }
    await finishWrite(`${resource.title} berhasil disimpan`, editor.returnTo, activeItemId)
  } catch (error) {
    if (mutationStarted && isUnknownMutationOutcome(error)) {
      needsReconcile = true
      store.setState({ reconcileVisible: true })
    } else if (mutationStarted) pendingMutation = null
    const duplicate = resource.collection === 'khotibs' && isApiError(error) && error.status === 409
    store.setState({
      editorError:
        (duplicate ? `Khotib “${read('name')}” sudah terdaftar.` : errorMessage(error)) +
        (needsReconcile
          ? ' Hasil penulisan belum dapat dipastikan. Muat ulang data sebelum mencoba kembali.'
          : ''),
    })
  } finally {
    writing = false
    store.setState({ saveDisabled: needsReconcile })
  }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

function dialogBody(): HTMLElement | null {
  return document.querySelector<HTMLElement>('#management-dialog .management-dialog-body')
}

export async function renderSettings(draft: ISettingsDraft | null = null): Promise<void> {
  const sequence = ++requestSequence
  const generation = getSessionGeneration()
  const loadingStatus = { text: 'Memuat pengaturan dan kategori…', isError: false }
  store.setState({ status: loadingStatus })
  try {
    activeList = 'settings'
    const { open: wasOpen, mode: previousMode } = store.getState()
    let previousScroll = 0
    if (wasOpen)
      previousScroll = previousMode === 'settings' ? (dialogBody()?.scrollTop ?? 0) : listScroll
    store.setState({ settingsLoading: true })
    await Promise.all([
      requirePermission('app_settings', 'read'),
      requirePermission('categories', 'read'),
    ])
    const [settings, rows] = await Promise.all([
      readSettings(true),
      listAllItems<Row>('categories', { authenticated: true, sort: 'sort,id' }),
    ])
    if (sequence !== requestSequence || !isSignedIn() || generation !== getSessionGeneration())
      return
    currentSettings = settings
    currentCategories = rows.map(toCategory)
    const categories = currentCategories
    const [canEdit, canDelete] = await Promise.all([
      Promise.all(categories.map((category) => itemAllowed('categories', 'update', category.id))),
      Promise.all(categories.map((category) => itemAllowed('categories', 'delete', category.id))),
    ])
    // Closed while it was reloading: do not open it again.
    if (wasOpen && !store.getState().open) {
      store.setState({ settingsLoading: false })
      return
    }
    store.setState({
      mode: 'settings',
      title: 'Pengaturan',
      settings: {
        settings,
        categories,
        canEdit,
        canDelete,
        renderId: ++renderId,
        scroll: previousScroll,
        draft,
      },
      settingsLoading: false,
      viewMessage: '',
      viewNotice: '',
      settingsSubmitDisabled:
        access('app_settings', 'update') === 'none' && access('categories', 'update') === 'none',
      wide: true,
      open: true,
    })
  } finally {
    // Every exit ends the loading message, unless something newer has replaced it.
    if (store.getState().status === loadingStatus) setStatus('')
  }
}

export async function saveSettings(
  read: (key: string) => string,
  exclusions: Map<string, boolean>,
): Promise<void> {
  if (writing || needsReconcile) return
  writing = true
  store.setState({ settingsSubmitDisabled: true, viewMessage: '', viewNotice: '' })
  let changed: Record<string, unknown>
  let changedCategories: ICategoryChange[]
  try {
    if (!currentSettings) throw new Error('Pengaturan belum dimuat.')
    changed = changedSettings(read, currentSettings)
    changedCategories = changedExclusions(exclusions, currentCategories)
  } catch (error) {
    const tab = error instanceof SettingsFieldError ? settingsTabOf(error.key) : undefined
    store.setState({
      viewMessage: errorMessage(error),
      settingsSubmitDisabled: false,
      ...(tab ? { settingsTab: tab } : {}),
    })
    writing = false
    return
  }
  let saved = 0
  let unknownOutcome = false
  const failures: string[] = []
  for (const change of changedCategories) {
    let mutationStarted = false
    try {
      await requirePermission('categories', 'update', {
        itemId: change.id,
        fields: ['is_excluded'],
      })
      mutationStarted = true
      await updateItem('categories', change.id, { is_excluded: change.value })
      saved++
    } catch (error) {
      failures.push(`Kategori “${change.name}”: ${errorMessage(error)}`)
      unknownOutcome ||= mutationStarted && isUnknownMutationOutcome(error)
    }
  }
  if (Object.keys(changed).length) {
    let mutationStarted = false
    try {
      await requirePermission('app_settings', 'update', { fields: Object.keys(changed) })
      mutationStarted = true
      await updateSettings(changed)
      saved++
    } catch (error) {
      failures.push(`Pengaturan masjid: ${errorMessage(error)}`)
      unknownOutcome ||= mutationStarted && isUnknownMutationOutcome(error)
    }
  }
  writing = false
  if (unknownOutcome) needsReconcile = true
  let refreshed = false
  try {
    const [rows, settings] = await Promise.all([
      listAllItems<Row>('categories', { authenticated: true, sort: 'sort,id' }),
      readSettings(true),
    ])
    // The open form is not re-rendered here: failed inputs stay as typed.
    currentCategories = rows.map(toCategory)
    currentSettings = settings
    refreshed = true
  } catch {
    failures.push(
      'Perubahan mungkin tersimpan, tetapi penyegaran data gagal. Muat ulang sebelum mencoba kembali.',
    )
    needsReconcile = true
  }
  if (saved > 0 && refreshed) {
    try {
      await refreshPortal()
    } catch (error) {
      failures.push(
        `Pengaturan tersimpan, tetapi data portal gagal diperbarui: ${errorMessage(error)}`,
      )
    }
  }
  if (refreshed && unknownOutcome) {
    const categoriesMatch = changedCategories.every(
      (change) =>
        currentCategories.find((category) => String(category.id) === String(change.id))
          ?.is_excluded === change.value,
    )
    const settingsMatch = Object.entries(changed).every(
      ([key, value]) => currentSettings?.[key as keyof ISettings] === value,
    )
    if (categoriesMatch && settingsMatch) {
      needsReconcile = false
      setStatus('Pengaturan berhasil disimpan dan diverifikasi.')
      await renderSettings()
      store.setState({
        viewNotice:
          'Perubahan berhasil diverifikasi dari data terbaru. Tidak perlu mengulangi penyimpanan.',
      })
      return
    }
  }
  if (failures.length) {
    store.setState({
      viewMessage: `${saved} operasi tersimpan. ${failures.join(' ')}${needsReconcile ? ' Periksa data terbaru sebelum mengulangi.' : ' Isian yang gagal tetap dipertahankan.'}`,
      settingsSubmitDisabled: needsReconcile,
      reconcileVisible: needsReconcile,
    })
    setStatus('Sebagian pengaturan gagal disimpan; hasil per operasi ditampilkan di bawah.', true)
    return
  }
  if (!refreshed) {
    needsReconcile = true
    store.setState({
      viewMessage:
        'Perubahan berhasil dikirim, tetapi data terbaru belum dapat dimuat. Muat ulang sebelum melakukan perubahan lagi.',
      settingsSubmitDisabled: true,
      reconcileVisible: true,
    })
    return
  }
  const notice = saved
    ? 'Pengaturan berhasil disimpan dan data terbaru telah dimuat.'
    : 'Tidak ada perubahan untuk disimpan.'
  setStatus(notice)
  await renderSettings()
  store.setState({ viewNotice: notice })
}

// ---------------------------------------------------------------------------
// Khotib list
// ---------------------------------------------------------------------------

export async function renderKhotibs(): Promise<void> {
  const sequence = ++requestSequence
  const generation = getSessionGeneration()
  const { open: wasOpen, mode: previousMode } = store.getState()
  const scroll = !wasOpen
    ? 0
    : previousMode === 'khotibs'
      ? (dialogBody()?.scrollTop ?? 0)
      : listScroll
  const items = await loadKhotibs()
  if (sequence !== requestSequence || !isSignedIn() || generation !== getSessionGeneration()) return
  // Closed while it was reloading: do not open it again.
  if (wasOpen && !store.getState().open) return
  activeList = 'khotibs'
  store.setState({
    mode: 'khotibs',
    title: 'Kelola Khotib',
    khotibs: { items, renderId: ++renderId, scroll },
    viewMessage: '',
    viewNotice: '',
    wide: false,
    open: true,
  })
}

// ---------------------------------------------------------------------------
// Excel import (Astro openImport / importTransactions; parsing moved to the backend)
// ---------------------------------------------------------------------------

const IMPORT_ERROR_CODES = ['IMPORT_INVALID_FILE', 'IMPORT_INVALID_ROWS']

function setImport(patch: Partial<IImportState>): void {
  const view = store.getState().importView
  if (view) store.setState({ importView: { ...view, ...patch } })
}

/** The backend's per-row / per-file messages (Indonesian) when it rejected the workbook. */
function importErrors(error: unknown): string[] {
  if (isApiError(error)) {
    const messages = error.details
      .filter((detail) => IMPORT_ERROR_CODES.includes(detail.code) && detail.message)
      .map((detail) => detail.message)
    if (messages.length) return messages
  }
  return [errorMessage(error)]
}

function importPreview(result: ITransactionImportResult): string {
  return result.duplicates
    ? `Valid: ${result.total} baris terbaca (${result.fresh} baru, ${result.duplicates} duplikat).`
    : `Valid: ${result.total} baris siap disimpan`
}

const transactionFields = () => resourceFor('transactions')?.fields.map((field) => field.key) ?? []

export async function openImport(): Promise<void> {
  if (writing) return
  if (needsReconcile) {
    // An import with an unknown outcome: reopen it so "Periksa status terbaru" is reachable.
    if (pendingImport && store.getState().importView)
      store.setState({ mode: 'import', title: 'Impor Excel', wide: false, open: true })
    return
  }
  try {
    await requirePermission('transactions', 'create', { fields: transactionFields() })
    activeList = null
    store.setState({
      mode: 'import',
      title: 'Impor Excel',
      wide: false,
      importView: {
        renderId: ++renderId,
        result: null,
        includeDuplicates: false,
        errors: [],
        preview: '',
        saveDisabled: false,
        reconcileVisible: false,
      },
      open: true,
    })
  } catch (error) {
    setStatus(errorMessage(error), true)
  }
}

/** A different file was picked: forget the previous validation. */
export function resetImport(): void {
  if (pendingImport) return
  setImport({
    result: null,
    includeDuplicates: false,
    errors: [],
    preview: '',
    saveDisabled: false,
  })
}

export function setImportIncludeDuplicates(include: boolean): void {
  setImport({ includeDuplicates: include })
}

async function runImportValidation(
  file: File | undefined,
): Promise<ITransactionImportResult | null> {
  setImport({ result: null, includeDuplicates: false, errors: [], preview: '' })
  try {
    if (!file) throw new Error('Pilih berkas Excel terlebih dahulu.')
    const result = await uploadTransactionImport(file, { dryRun: true })
    setImport({ result, preview: importPreview(result) })
    return result
  } catch (error) {
    setImport({ errors: importErrors(error) })
    return null
  }
}

/** "Validasi berkas": dry run on the server, nothing is written. */
export async function validateImport(file: File | undefined): Promise<void> {
  if (importing || pendingImport) return
  importing = true
  try {
    await runImportValidation(file)
  } finally {
    importing = false
  }
}

/** "Simpan transaksi": validates first when needed, then inserts all rows or none. */
export async function saveImport(file: File | undefined): Promise<void> {
  if (writing || needsReconcile || importing) return
  importing = true
  try {
    let result = store.getState().importView?.result ?? null
    if (!result) {
      result = await runImportValidation(file)
      // Duplicates found: stop so the user can decide on the checkbox (as Astro did).
      if (!result || result.duplicates > 0 || result.total === 0) return
    }
    const includeDuplicates = store.getState().importView?.includeDuplicates ?? false
    const count = result.fresh + (includeDuplicates ? result.duplicates : 0)
    if (count === 0) {
      setImport({ errors: ['Tidak ada transaksi baru untuk disimpan.'] })
      return
    }
    if (!file) {
      setImport({ errors: ['Pilih berkas Excel terlebih dahulu.'] })
      return
    }
    await commitImport(file, result, includeDuplicates, count)
  } finally {
    importing = false
  }
}

async function commitImport(
  file: File,
  validated: ITransactionImportResult,
  includeDuplicates: boolean,
  count: number,
): Promise<void> {
  writing = true
  let mutationStarted = false
  setImport({ saveDisabled: true, errors: [], preview: `Menyimpan ${count} transaksi…` })
  try {
    await requirePermission('transactions', 'create', { fields: transactionFields() })
    mutationStarted = true
    pendingImport = { file, expectedNew: validated.fresh }
    const committed = await uploadTransactionImport(file, { dryRun: false, includeDuplicates })
    pendingImport = null
    writing = false
    closeDialog()
    setStatus(`${committed.saved} transaksi berhasil diimpor.`)
    try {
      await refreshPortal()
    } catch (error) {
      setStatus(
        `${committed.saved} transaksi berhasil diimpor, tetapi data portal gagal diperbarui: ${errorMessage(error)}`,
        true,
      )
    }
  } catch (error) {
    const unknown = mutationStarted && isUnknownMutationOutcome(error)
    if (unknown) {
      needsReconcile = true
    } else {
      pendingImport = null
    }
    setImport({
      // A rejected import wrote nothing: the file is validated again on the next save.
      result: unknown ? validated : null,
      preview: '',
      errors: [
        ...importErrors(error),
        ...(unknown
          ? ['Hasil impor belum dapat dipastikan. Periksa status sebelum memulai impor lain.']
          : []),
      ],
      saveDisabled: unknown,
      reconcileVisible: unknown,
    })
    setStatus(
      unknown
        ? 'Impor belum dapat dipastikan; periksa status terbaru.'
        : 'Impor tidak selesai; tidak ada transaksi yang disimpan.',
      true,
    )
  } finally {
    writing = false
  }
}

/**
 * "Periksa status terbaru" after an import with an unknown outcome. The insert is all or
 * nothing, so a dry run of the same file tells whether it happened: its new rows are now
 * reported as duplicates.
 */
export async function reconcileImport(): Promise<void> {
  const pending = pendingImport
  if (!pending || writing || !isSignedIn()) return
  writing = true
  try {
    const check = await uploadTransactionImport(pending.file, { dryRun: true })
    let portalRefreshError = ''
    try {
      await refreshPortal()
    } catch (error) {
      portalRefreshError = ` Data portal belum diperbarui: ${errorMessage(error)}`
    }
    pendingImport = null
    needsReconcile = false
    if (pending.expectedNew > 0 && check.fresh === 0) {
      closeDialog()
      setStatus(
        `Impor sudah tersimpan dan diverifikasi. Tidak perlu mengulangi.${portalRefreshError}`,
      )
      return
    }
    setImport({
      result: check,
      includeDuplicates: false,
      preview: importPreview(check),
      errors: [],
      saveDisabled: false,
      reconcileVisible: false,
    })
    setStatus(
      check.fresh === pending.expectedNew
        ? `Data terbaru memastikan impor belum diterapkan; Anda dapat mencoba kembali.${portalRefreshError}`
        : `Data terbaru berhasil dimuat; periksa hasil validasi sebelum menyimpan.${portalRefreshError}`,
      Boolean(portalRefreshError),
    )
  } catch (error) {
    setStatus(`Data terbaru belum dapat dipastikan: ${errorMessage(error)}`, true)
  } finally {
    writing = false
  }
}

// ---------------------------------------------------------------------------
// Reconcile
// ---------------------------------------------------------------------------

/** Unsaved settings inputs. Only exclusions the admin changed are kept, and not the one of the
 * category that was just written: an old checkbox must not undo what the editor saved. */
function captureSettingsDraft(writtenId?: TItemId | null): ISettingsDraft | null {
  const form = document.getElementById('management-settings-form')
  if (!(form instanceof HTMLFormElement)) return null
  const fields: [string, string][] = []
  for (const control of form.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >('input[name]:not([data-category-id]), textarea[name], select[name]'))
    fields.push([control.name, control.value])
  const categories: [string, boolean][] = [
    ...form.querySelectorAll<HTMLInputElement>('input[data-category-id]'),
  ]
    .map((control): [string, boolean] => [control.dataset.categoryId ?? '', control.checked])
    .filter(([id, checked]) => {
      const category = currentCategories.find((item) => String(item.id) === id)
      return category && id !== String(writtenId) && checked !== category.is_excluded
    })
  return { fields, categories }
}

export async function reconcile(): Promise<void> {
  if (pendingImport) return reconcileImport()
  if (!isSignedIn() || writing) return
  const generation = getSessionGeneration()
  const { open, mode, editor } = store.getState()
  const returnTo = open && mode === 'editor' ? (editor?.returnTo ?? null) : null
  const draft =
    activeList === 'settings' || returnTo === 'settings'
      ? captureSettingsDraft(returnTo ? editor?.itemId : null)
      : null
  writing = true
  clearPermissionCache()
  try {
    const permissions = await currentPermissions(true)
    store.setState({ permissions })
    if (!(await hasManagementAccess()) || !isSignedIn() || generation !== getSessionGeneration()) {
      throw new Error('Izin pengelolaan atau sesi tidak lagi berlaku.')
    }
    let outcome: 'applied' | 'not-applied' | null = null
    if (pendingMutation) outcome = await inspectMutation(pendingMutation)
    if (activeList === 'settings') await renderSettings(draft)
    else if (activeList === 'khotibs') await renderKhotibs()
    if (!isSignedIn() || generation !== getSessionGeneration()) {
      throw new Error('Sesi berubah saat memeriksa data terbaru.')
    }
    let portalRefreshError = ''
    try {
      await refreshPortal()
    } catch (error) {
      portalRefreshError = ` Data portal belum diperbarui: ${errorMessage(error)}`
    }
    if (outcome === 'applied') {
      pendingMutation = null
      if (returnTo) portalRefreshError += await reloadList(returnTo, draft)
      else if (!activeList) closeDialog()
    } else if (outcome === 'not-applied') {
      pendingMutation = null
    }
    needsReconcile = false
    store.setState({ saveDisabled: false, reconcileVisible: false })
    if (outcome === 'applied') {
      setStatus(
        `Perubahan sudah tersimpan dan diverifikasi. Tidak perlu mengulangi.${portalRefreshError}`,
      )
    } else if (outcome === 'not-applied') {
      setStatus(
        `Data terbaru memastikan perubahan belum diterapkan; Anda dapat mencoba kembali.${portalRefreshError}`,
      )
    } else {
      setStatus(
        `Data terbaru berhasil dimuat; perubahan dapat dilanjutkan.${portalRefreshError}`,
        Boolean(portalRefreshError),
      )
    }
    if (activeList) {
      const { text, isError } = store.getState().status
      store.setState(isError ? { viewMessage: text } : { viewNotice: text })
    }
  } catch (error) {
    reportError(`Data terbaru belum dapat dipastikan: ${errorMessage(error)}`)
  } finally {
    writing = false
  }
}

// ---------------------------------------------------------------------------
// Triggers and session
// ---------------------------------------------------------------------------

async function handleTrigger({ action, collection, id, date }: IManagementTrigger): Promise<void> {
  const resource = resourceFor(collection)
  if (action === 'settings') {
    activeList = 'settings'
    store.setState({ settingsTab: 'profile' })
    try {
      await renderSettings()
    } catch (error) {
      setStatus(`Pengaturan gagal dimuat: ${errorMessage(error)}`, true)
    }
  } else if (action === 'manage-khotibs') {
    try {
      await renderKhotibs()
    } catch (error) {
      setStatus(`Daftar khotib gagal dimuat: ${errorMessage(error)}`, true)
    }
  } else if (action === 'create' && resource) {
    await openCreate(resource)
  } else if (action === 'edit' && resource && id !== undefined) {
    await openEdit(resource, String(id))
  } else if (action === 'edit-current-verse' && resource) {
    const currentId = document.getElementById('vs')?.dataset.managementId
    if (currentId) await openEdit(resource, currentId)
    else await openCreate(resource)
  } else if (action === 'edit-khotib-date' && resource && date) {
    try {
      await requirePermission('khotib_schedules', 'read')
      const records = await listAllItems<Row>('khotib_schedules', {
        authenticated: true,
        filter: { date: { _eq: date } },
      })
      if (records[0]) await openEdit(resource, itemId(records[0]))
      else await openCreate(resource, { date })
    } catch (error) {
      setStatus(errorMessage(error), true)
    }
  } else if (action === 'import' && resource?.collection === 'transactions') {
    await openImport()
  }
}

let accessRequest = 0

async function refreshPermissions(): Promise<boolean> {
  const request = ++accessRequest
  if (!isSignedIn()) {
    store.setState({ allowed: false, permissions: null })
    return false
  }
  try {
    const permissions = await currentPermissions(true)
    const allowed = await hasManagementAccess()
    if (request !== accessRequest) return allowed
    store.setState({ allowed, permissions })
    if (!allowed) closeDialog()
    return allowed
  } catch (error) {
    if (request === accessRequest) {
      store.setState({ allowed: false, permissions: null })
      closeDialog()
      setStatus(`Izin pengelolaan tidak dapat diverifikasi: ${errorMessage(error)}`, true)
    }
    return false
  }
}

/** Wires the controls to the flows and keeps access in step with the session. Call once. */
export function startManagement(): () => void {
  store.setState({ trigger: (request) => void handleTrigger(request) })
  sessionGeneration = getSessionGeneration()
  if (isSignedIn()) void refreshPermissions()
  return subscribe(() => {
    const generation = getSessionGeneration()
    // app.ts hid every control on each auth change before management.ts re-read permissions.
    store.setState({ allowed: false })
    if (generation !== sessionGeneration || !isSignedIn()) {
      sessionGeneration = generation
      currentCategories = []
      currentSettings = null
      needsReconcile = needsReconcile || pendingMutation !== null || pendingImport !== null
      closeDialog()
    }
    if (isSignedIn()) void refreshPermissions()
    else {
      accessRequest++
      store.setState({ permissions: null })
    }
  })
}
