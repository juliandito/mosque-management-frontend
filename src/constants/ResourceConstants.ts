// Management resource registry: the editor form of each collection (port of `resources`,
// `settingsFields` and `settingsGroups` in Astro scripts/management.ts).
//
// To make a new collection editable: add it to CollectionConstants.ts, add a resource here,
// and a branch in pages/management/utils/validateForm.ts.
import type { TCollection } from './CollectionConstants'

/** `search-select`: a searchable list (components/ui/SearchableSelect.tsx), for options that are
 * many or grow. */
export type TFieldKind =
  'text' | 'textarea' | 'date' | 'select' | 'search-select' | 'number' | 'money'

export interface IFieldOption {
  value: string
  label: string
}

export interface IField {
  key: string
  label: string
  kind?: TFieldKind
  required?: boolean
  options?: readonly IFieldOption[]
  maxLength?: number
  dir?: 'rtl'
  step?: string
  hint?: string
  /** `search-select` only. */
  placeholder?: string
  /** `search-select` only: the options are suggestions, any text is valid. */
  allowCustom?: boolean
}

export interface IResource {
  collection: TCollection
  title: string
  fields: readonly IField[]
  /**
   * Fields used to look up a create whose outcome is unknown (reconcile, doc §9c). Only Go
   * filterable fields; the full payload is then compared on the client.
   */
  reconcileFilter: readonly string[]
}

const options = {
  transactionType: [
    { value: 'in', label: 'Pemasukan' },
    { value: 'out', label: 'Pengeluaran' },
  ],
  via: [
    { value: 'BRI', label: 'BRI' },
    { value: 'CASH', label: 'CASH' },
  ],
  status: [
    { value: 'published', label: 'Terbit' },
    { value: 'draft', label: 'Draf' },
  ],
  categoryType: [
    { value: 'in', label: 'Pemasukan' },
    { value: 'out', label: 'Pengeluaran' },
    { value: 'both', label: 'Keduanya' },
  ],
} as const

export const RESOURCES: readonly IResource[] = [
  {
    collection: 'transactions',
    title: 'Transaksi',
    fields: [
      { key: 'date', label: 'Tanggal', kind: 'date', required: true },
      {
        key: 'type',
        label: 'Jenis',
        kind: 'select',
        required: true,
        options: options.transactionType,
      },
      { key: 'via', label: 'Via', kind: 'select', required: true, options: options.via },
      {
        key: 'category',
        label: 'Kategori',
        kind: 'search-select',
        required: true,
        placeholder: 'Pilih kategori',
      },
      { key: 'description', label: 'Keterangan', required: true },
      { key: 'amount', label: 'Nominal (Rp)', kind: 'money', required: true },
      {
        key: 'status',
        label: 'Status publikasi',
        kind: 'select',
        required: true,
        options: options.status,
      },
    ],
    reconcileFilter: ['date', 'type', 'via', 'category', 'status', 'amount'],
  },
  {
    collection: 'categories',
    title: 'Kategori',
    fields: [
      { key: 'name', label: 'Nama kategori', required: true },
      {
        key: 'type',
        label: 'Jenis kategori',
        kind: 'select',
        required: true,
        options: options.categoryType,
      },
      {
        key: 'is_excluded',
        label: 'Kecualikan dari laporan keuangan',
        kind: 'select',
        required: true,
        options: [
          { value: 'false', label: 'Tidak' },
          { value: 'true', label: 'Ya' },
        ],
      },
      { key: 'sort', label: 'Urutan (opsional)', kind: 'number' },
    ],
    reconcileFilter: ['name', 'type', 'is_excluded'],
  },
  {
    collection: 'kajian_schedules',
    title: 'Jadwal Kajian',
    fields: [
      { key: 'date', label: 'Tanggal', kind: 'date', required: true },
      { key: 'time_label', label: 'Waktu' },
      {
        key: 'speaker',
        label: 'Pemateri',
        kind: 'search-select',
        allowCustom: true,
        placeholder: 'Cari atau ketik nama',
      },
      { key: 'topic', label: 'Tema', kind: 'textarea' },
      { key: 'sort', label: 'Urutan (opsional)', kind: 'number' },
    ],
    reconcileFilter: ['date', 'speaker', 'topic'],
  },
  {
    collection: 'khotib_schedules',
    title: 'Jadwal Khotib',
    fields: [
      { key: 'date', label: 'Tanggal Jumat', kind: 'date', required: true },
      {
        key: 'khotib_name',
        label: 'Nama Khotib',
        kind: 'search-select',
        maxLength: 255,
        hint: 'Ketik untuk mencari. Nama yang belum terdaftar dapat langsung ditambahkan.',
      },
      { key: 'notes', label: 'Keterangan (Opsional)', kind: 'textarea' },
    ],
    reconcileFilter: ['date', 'khotib_name'],
  },
  {
    collection: 'khotibs',
    title: 'Khotib',
    fields: [{ key: 'name', label: 'Nama khotib', required: true, maxLength: 255 }],
    reconcileFilter: ['name'],
  },
  {
    collection: 'weekly_verses',
    title: 'Ayat Pekanan',
    fields: [
      { key: 'arabic', label: 'Teks Arab', kind: 'textarea', required: true, dir: 'rtl' },
      { key: 'translation', label: 'Terjemahan', kind: 'textarea', required: true },
      { key: 'reference', label: 'Referensi', required: true },
      { key: 'week_order', label: 'Urutan Pekan (opsional)', kind: 'number' },
    ],
    reconcileFilter: ['reference', 'week_order'],
  },
]

export function resourceFor(collection: string | undefined): IResource | undefined {
  return RESOURCES.find((resource) => resource.collection === collection)
}

export const SETTINGS_FIELDS: readonly IField[] = [
  { key: 'mosque_name', label: 'Nama Masjid' },
  { key: 'mosque_subtitle', label: 'Subjudul' },
  { key: 'address', label: 'Alamat', kind: 'textarea' },
  { key: 'youtube_url', label: 'URL YouTube', hint: 'Tautan kanal atau video, diawali https://.' },
  {
    key: 'hijri_offset',
    label: 'Koreksi Tanggal Hijriyah (hari)',
    kind: 'select',
    hint: 'Geser tanggal Hijriyah -2 sampai +2 hari dari perhitungan.',
    options: [-2, -1, 0, 1, 2].map((value) => ({
      value: String(value),
      label: value > 0 ? `+${value}` : String(value),
    })),
  },
  {
    key: 'last_updated',
    label: 'Tanggal Pembaruan',
    kind: 'date',
    hint: 'Tanggal terakhir data masjid diperbarui.',
  },
  {
    key: 'prayer_lat',
    label: 'Lintang Salat',
    kind: 'number',
    step: 'any',
    hint: 'Koordinat desimal, contoh -6.2615.',
  },
  {
    key: 'prayer_lng',
    label: 'Bujur Salat',
    kind: 'number',
    step: 'any',
    hint: 'Koordinat desimal, contoh 106.8106.',
  },
]

export type TSettingsTab = 'profile' | 'time' | 'categories'

/** Tabs of the settings dialog, in order. `categories` holds the category list. */
export const SETTINGS_TABS: readonly { id: TSettingsTab; label: string }[] = [
  { id: 'profile', label: 'Profil' },
  { id: 'time', label: 'Waktu & Lokasi' },
  { id: 'categories', label: 'Kategori' },
]

export const SETTINGS_GROUPS: readonly {
  tab: TSettingsTab
  title: string
  description: string
  keys: readonly string[]
}[] = [
  {
    tab: 'profile',
    title: 'Identitas Masjid',
    description: 'Nama, alamat, dan kanal YouTube yang tampil di portal.',
    keys: ['mosque_name', 'mosque_subtitle', 'address', 'youtube_url'],
  },
  {
    tab: 'time',
    title: 'Tanggal & Waktu',
    description: 'Penyesuaian tanggal Hijriyah dan tanggal pembaruan data.',
    keys: ['hijri_offset', 'last_updated'],
  },
  {
    tab: 'time',
    title: 'Lokasi Salat',
    description: 'Koordinat dipakai untuk perkiraan jadwal salat Jakarta Selatan.',
    keys: ['prayer_lat', 'prayer_lng'],
  },
]

/** Tab that shows a settings field. */
export function settingsTabOf(key: string): TSettingsTab | undefined {
  return SETTINGS_GROUPS.find((group) => group.keys.includes(key))?.tab
}

export const FULL_WIDTH_SETTINGS = new Set(['address', 'youtube_url'])
