// Collection registry. One entry per Go `/items/<collection>` resource; it must match the
// backend request DTOs (internal/dto/*_request.go: the decoder rejects unknown fields) and
// internal/constants/list_fields.go (sort/filter allow-lists).
//
// To add a collection: add an entry here, a wire type in interfaces/, and (if editable from
// the portal) a resource in ResourceConstants.ts.

export const COLLECTIONS = {
  transactions: {
    editableFields: ['date', 'type', 'via', 'category', 'description', 'amount', 'status'],
    sortable: ['id', 'date', 'amount', 'category', 'via', 'type', 'status'],
    filterable: ['id', 'date', 'type', 'via', 'category', 'status', 'description', 'amount'],
  },
  categories: {
    editableFields: ['name', 'type', 'is_excluded', 'sort'],
    sortable: ['id', 'name', 'type', 'sort'],
    filterable: ['id', 'name', 'type', 'is_excluded'],
  },
  kajian_schedules: {
    editableFields: ['date', 'time_label', 'speaker', 'topic', 'sort'],
    sortable: ['id', 'date', 'sort'],
    filterable: ['id', 'date', 'speaker', 'topic'],
  },
  khotib_schedules: {
    editableFields: ['date', 'year', 'month', 'day', 'khotib_name', 'notes'],
    sortable: ['id', 'date', 'year', 'month', 'day'],
    filterable: ['id', 'date', 'year', 'month', 'khotib_name'],
  },
  khotibs: {
    editableFields: ['name'],
    sortable: ['id', 'name'],
    filterable: ['id', 'name'],
  },
  weekly_verses: {
    editableFields: ['arabic', 'translation', 'reference', 'week_order'],
    sortable: ['id', 'week_order', 'reference'],
    filterable: ['id', 'week_order', 'reference'],
  },
} as const satisfies Record<
  string,
  { editableFields: readonly string[]; sortable: readonly string[]; filterable: readonly string[] }
>

export type TCollection = keyof typeof COLLECTIONS

export const SETTINGS_COLLECTION = 'app_settings'

export const SETTINGS_EDITABLE_FIELDS = [
  'mosque_name',
  'mosque_subtitle',
  'address',
  'youtube_url',
  'hijri_offset',
  'last_updated',
  'prayer_lat',
  'prayer_lng',
] as const

/** Collections the portal may manage (permission checks refuse anything else). */
export const MANAGED_COLLECTIONS: readonly string[] = [
  ...Object.keys(COLLECTIONS),
  SETTINGS_COLLECTION,
]

export const PERMISSION_ACTIONS = ['create', 'read', 'update', 'delete'] as const

/** Go `limit` maximum (handler/request.go). */
export const LIST_LIMIT_MAX = 100

export function isCollection(value: string): value is TCollection {
  return Object.hasOwn(COLLECTIONS, value)
}
