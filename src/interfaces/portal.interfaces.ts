// Portal data contracts.
//
// Wire types (`I*ApiItem`) mirror the Go backend JSON exactly (snake_case, see
// docs/astro-to-react-migration.md §1.2.6). View models are what the UI consumes; the
// mapping lives only in services/portal.service.ts.

export type TItemId = string | number
export type TTransactionType = 'in' | 'out'
export type TPaymentMethod = 'BRI' | 'CASH'
export type TTransactionStatus = 'published' | 'draft'
export type TCategoryType = 'in' | 'out' | 'both'

// ---------------------------------------------------------------------------
// Wire format (Go backend responses)
// ---------------------------------------------------------------------------

export interface ITransactionApiItem {
  id: number
  date: string
  type: string
  via: string
  category: string
  description: string
  amount: string | number
  status: string | null
}

export interface ICategoryApiItem {
  id: number
  name: string
  type: string
  is_excluded: boolean
  sort: number | null
}

export interface IKajianScheduleApiItem {
  id: number
  date: string | null
  time_label: string | null
  speaker: string | null
  topic: string | null
  sort: number | null
}

export interface IKhotibScheduleApiItem {
  id: number
  date: string
  year: number
  month: number
  day: number
  khotib_name: string | null
  notes: string | null
}

export interface IWeeklyVerseApiItem {
  id: number
  arabic: string
  translation: string
  reference: string
  week_order: number | null
}

export interface IAppSettingsApiItem {
  id?: number
  mosque_name: string | null
  mosque_subtitle: string | null
  address: string | null
  youtube_url: string | null
  hijri_offset: number | null
  last_updated: string | null
  prayer_lat: number | null
  prayer_lng: number | null
}

/** POST /items/transactions/import response `data` (E15). */
export interface ITransactionImportApiResult {
  dry_run: boolean
  total: number
  new: number
  duplicates: number
  saved: number
  duplicate_rows: ITransactionImportApiRow[]
}

export interface ITransactionImportApiRow {
  line: number
  date: string
  type: string
  via: string
  category: string
  description: string
  amount: string | number
  reason?: string
}

// ---------------------------------------------------------------------------
// View models
// ---------------------------------------------------------------------------

export interface ITransaction {
  id: TItemId
  date: string
  type: TTransactionType
  via: TPaymentMethod
  /** Non-negative whole rupiah as a decimal string (exact; never a float). */
  amount: string
  category: string
  description: string
  status?: TTransactionStatus
}

export interface ICategory {
  id: TItemId
  name: string
  type: TCategoryType
  is_excluded: boolean
  sort: number | null
}

export interface IKajian {
  id: TItemId
  /**
   * Jakarta calendar date in YYYY-MM-DD form, or `null` when the stored row has no readable
   * date. Undated rows are kept so managers can complete them instead of failing the portal.
   */
  date: string | null
  time: string
  speaker: string
  theme: string
  sort: number | null
}

export interface IKhotib {
  id: TItemId
  date: string
  name: string
  notes: string
  off: boolean
}

/** A khotib of the managed list (`/items/khotibs`); schedules store the name. */
export interface IRegisteredKhotib {
  id: TItemId
  name: string
}

export interface IVerse {
  id?: TItemId
  arabic: string
  text: string
  source: string
  weekOrder: number | null
}

export interface ISettings {
  mosque_name: string | null
  mosque_subtitle: string | null
  address: string | null
  youtube_url: string | null
  hijri_offset: number | null
  last_updated: string | null
  prayer_lat: number | null
  prayer_lng: number | null
}

/** Everything the public portal renders. Readable names for the Astro `State` keys. */
export interface IPortalState {
  /** Astro `tx`. Newest first. For admin this includes drafts (see selectPublishedTransactions). */
  transactions: ITransaction[]
  categories: ICategory[]
  /** Astro `cin`: category names usable for income. */
  incomeCategoryNames: string[]
  /** Astro `cout`: category names usable for expenses. */
  expenseCategoryNames: string[]
  /** Astro `ex`: categories excluded from income/expense reporting (never from balances). */
  excludedCategoryNames: string[]
  /** Astro `kjl`. */
  kajian: IKajian[]
  /** Astro `kh`. */
  khotib: IKhotib[]
  verses: IVerse[]
  settings: ISettings | null
  /** Astro `hoff`. */
  hijriOffset: number
  /** Astro `upd`. */
  lastUpdated: string
}

export type TDataSource = 'api' | 'fallback'

/** Result of an Excel import upload: a dry run (validation) or a commit. */
export interface ITransactionImportResult {
  dryRun: boolean
  /** Valid rows read from the workbook. */
  total: number
  /** Rows that are neither stored already nor repeated in the file. */
  fresh: number
  duplicates: number
  /** Rows inserted (0 for a dry run). */
  saved: number
  duplicateRows: ITransactionImportRow[]
}

export interface ITransactionImportRow {
  /** 1-based worksheet row. */
  line: number
  date: string
  type: TTransactionType
  via: string
  category: string
  description: string
  /** Whole rupiah as a decimal string. */
  amount: string
  /** `existing`: already stored; `file`: repeats an earlier row of the workbook. */
  reason: 'existing' | 'file'
}
