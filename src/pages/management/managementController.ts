// Management flows. Port of Astro scripts/management.ts (openCreate, openEdit, removeItem,
// submitForm, renderSettings, saveSettings, reconcile, refreshPermissions). DOM building is
// replaced by store updates that ManagementSection renders; the order of permission checks,
// requests, messages and the "unknown outcome" handling is unchanged.
import { resourceFor, type IResource } from '@/constants/ResourceConstants'
import type { TPermissionAction } from '@/interfaces/auth.interfaces'
import type { ICategory, ISettings, TItemId } from '@/interfaces/portal.interfaces'
import {
  getItemPermissions,
  getSessionGeneration,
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
import {
  clearPermissionCache,
  currentPermissions,
  hasManagementAccess,
  requirePermission,
} from '@/services/permissions.service'
import { readSettings, updateSettings } from '@/services/settings.service'
import {
  useManagementStore,
  type IManagementTrigger,
  type ISettingsDraft,
} from '@/store/useManagementStore'
import { usePortalStore } from '@/store/usePortalStore'
import { inspectMutation, type IPendingMutation } from './utils/inspectMutation'
import {
  changedExclusions,
  changedSettings,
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
let activeIsSettings = false
// Baselines the settings save compares against (Astro currentSettings/currentCategories).
let currentSettings: ISettings | null = null
let currentCategories: ICategory[] = []

const store = useManagementStore
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba kembali.'

export function setStatus(text: string, isError = false): void {
  store.setState({ status: { text, isError } })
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

async function loadKhotibNames(): Promise<string[]> {
  await requirePermission('khotib_schedules', 'read')
  const rows = await listAllItems<Row>('khotib_schedules', { authenticated: true, sort: 'date,id' })
  return [...new Set(rows.map((item) => String(item.khotib_name ?? '').trim()).filter(Boolean))]
}

/** Astro showed the editor view (and hid the settings host) before loading the form's lists. */
function showEditorView(): void {
  activeIsSettings = false
  store.setState({ mode: 'editor' })
}

async function renderForm(
  resource: IResource,
  values: Row,
  itemIdValue: TItemId | null,
  editing: Row | null,
) {
  showEditorView()
  const transactionCategories =
    resource.collection === 'transactions' ? await loadTransactionCategories() : []
  const khotibNames = resource.collection === 'khotib_schedules' ? await loadKhotibNames() : []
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
      deleteVisible: Boolean(values.id) && access(resource.collection, 'delete') !== 'none',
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
    setStatus(errorMessage(error), true)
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
    setStatus(errorMessage(error), true)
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

export async function removeItem(resource: IResource, item: Row): Promise<void> {
  if (writing || needsReconcile) return
  let mutationStarted = false
  try {
    const id = itemId(item)
    await requirePermission(resource.collection, 'delete', { itemId: id })
    if (
      !window.confirm(
        `Hapus ${resource.title.toLocaleLowerCase('id')} ini? Tindakan ini tidak dapat dibatalkan.`,
      )
    )
      return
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
    closeDialog()
    setStatus(`${resource.title} berhasil dihapus.`)
    try {
      await refreshPortal()
    } catch (error) {
      setStatus(
        `${resource.title} berhasil dihapus, tetapi data portal gagal diperbarui: ${errorMessage(error)}`,
        true,
      )
    }
  } catch (error) {
    if (mutationStarted && isUnknownMutationOutcome(error)) {
      needsReconcile = true
      store.setState({ reconcileVisible: true })
    } else if (mutationStarted) pendingMutation = null
    setStatus(
      errorMessage(error) + (needsReconcile ? ' Muat ulang data sebelum mencoba kembali.' : ''),
      true,
    )
  } finally {
    writing = false
  }
}

export async function submitEditor(read: (key: string) => string): Promise<void> {
  const editor = store.getState().editor
  if (writing || needsReconcile || activeIsSettings || !editor) return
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
    closeDialog()
    setStatus(`${resource.title} berhasil disimpan.`)
    try {
      await refreshPortal()
    } catch (error) {
      setStatus(
        `${resource.title} berhasil disimpan, tetapi data portal gagal diperbarui: ${errorMessage(error)}`,
        true,
      )
    }
  } catch (error) {
    if (mutationStarted && isUnknownMutationOutcome(error)) {
      needsReconcile = true
      store.setState({ reconcileVisible: true })
    } else if (mutationStarted) pendingMutation = null
    store.setState({
      editorError:
        errorMessage(error) +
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
  setStatus('Memuat pengaturan dan kategori…')
  activeIsSettings = true
  const wasOpen = store.getState().open
  const previousScroll = wasOpen ? (dialogBody()?.scrollTop ?? 0) : 0
  store.setState({ settingsLoading: true })
  await Promise.all([
    requirePermission('app_settings', 'read'),
    requirePermission('categories', 'read'),
  ])
  const [settings, rows] = await Promise.all([
    readSettings(true),
    listAllItems<Row>('categories', { authenticated: true, sort: 'sort,id' }),
  ])
  if (sequence !== requestSequence || !isSignedIn() || generation !== getSessionGeneration()) return
  currentSettings = settings
  currentCategories = rows.map(toCategory)
  const categories = currentCategories
  const [canEdit, canDelete] = await Promise.all([
    Promise.all(categories.map((category) => itemAllowed('categories', 'update', category.id))),
    Promise.all(categories.map((category) => itemAllowed('categories', 'delete', category.id))),
  ])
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
    settingsMessage: '',
    settingsSubmitDisabled:
      access('app_settings', 'update') === 'none' && access('categories', 'update') === 'none',
    wide: true,
    open: true,
  })
  setStatus('Pengaturan siap. Kategori dan koreksi Hijriyah disimpan ke API masing-masing.')
}

export async function saveSettings(
  read: (key: string) => string,
  exclusions: Map<string, boolean>,
): Promise<void> {
  if (writing || needsReconcile) return
  writing = true
  store.setState({ settingsSubmitDisabled: true, settingsMessage: '' })
  let changed: Record<string, unknown>
  let changedCategories: ICategoryChange[]
  try {
    if (!currentSettings) throw new Error('Pengaturan belum dimuat.')
    changed = changedSettings(read, currentSettings)
    changedCategories = changedExclusions(exclusions, currentCategories)
  } catch (error) {
    store.setState({ settingsMessage: errorMessage(error), settingsSubmitDisabled: false })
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
      // Astro wrote this into the form's message line, then renderSettings() replaced the form.
      store.setState({
        settingsMessage:
          'Perubahan berhasil diverifikasi dari data terbaru. Tidak perlu mengulangi penyimpanan.',
      })
      setStatus('Pengaturan berhasil disimpan dan diverifikasi.')
      await renderSettings()
      return
    }
  }
  if (failures.length) {
    store.setState({
      settingsMessage: `${saved} operasi tersimpan. ${failures.join(' ')}${needsReconcile ? ' Periksa data terbaru sebelum mengulangi.' : ' Isian yang gagal tetap dipertahankan.'}`,
      settingsSubmitDisabled: needsReconcile,
    })
    setStatus('Sebagian pengaturan gagal disimpan; hasil per operasi ditampilkan di bawah.', true)
    return
  }
  if (!refreshed) {
    needsReconcile = true
    store.setState({
      settingsMessage:
        'Perubahan berhasil dikirim, tetapi data terbaru belum dapat dimuat. Muat ulang sebelum melakukan perubahan lagi.',
      settingsSubmitDisabled: true,
    })
    return
  }
  setStatus(
    saved
      ? 'Pengaturan berhasil disimpan dan data terbaru telah dimuat.'
      : 'Tidak ada perubahan untuk disimpan.',
  )
  await renderSettings()
}

// ---------------------------------------------------------------------------
// Reconcile
// ---------------------------------------------------------------------------

function captureSettingsDraft(): ISettingsDraft | null {
  const form = document.getElementById('management-settings-form')
  if (!(form instanceof HTMLFormElement)) return null
  const fields: [string, string][] = []
  for (const control of form.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >('input[name]:not([data-category-id]), textarea[name], select[name]'))
    fields.push([control.name, control.value])
  const categories: [string, boolean][] = [
    ...form.querySelectorAll<HTMLInputElement>('input[data-category-id]'),
  ].map((control) => [control.dataset.categoryId ?? '', control.checked])
  return { fields, categories }
}

export async function reconcile(): Promise<void> {
  if (!isSignedIn() || writing) return
  const generation = getSessionGeneration()
  const draft = activeIsSettings ? captureSettingsDraft() : null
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
    if (activeIsSettings) await renderSettings(draft)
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
      closeDialog()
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
  } catch (error) {
    setStatus(`Data terbaru belum dapat dipastikan: ${errorMessage(error)}`, true)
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
    activeIsSettings = true
    try {
      await renderSettings()
    } catch (error) {
      setStatus(`Pengaturan gagal dimuat: ${errorMessage(error)}`, true)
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
  }
  // 'import' is deferred to a backend endpoint (doc §8).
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
      needsReconcile = needsReconcile || pendingMutation !== null
      closeDialog()
    }
    if (isSignedIn()) void refreshPermissions()
    else {
      accessRequest++
      store.setState({ permissions: null })
    }
  })
}
