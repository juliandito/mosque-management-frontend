// Feature switches for work that is deliberately not shipped yet.

/** Excel import moves to a backend endpoint (migration doc §8). The menu item stays in the
 * DOM (hidden) so it can be switched on without markup changes. */
export const FEATURE_TRANSACTION_IMPORT = false
