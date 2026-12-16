// Feature switches for work that is deliberately not shipped yet.

/** "Impor Excel" in the finance split menu. The workbook is parsed by the Go backend
 * (POST /items/transactions/import, migration doc §8). */
export const FEATURE_TRANSACTION_IMPORT = true
