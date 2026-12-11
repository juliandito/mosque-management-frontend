// Rupiah input helpers, ported from mosque-management-client/src/scripts/management.ts.

/** Formats digits with dot thousands separators: "1500000" -> "1.500.000". */
export function formatMoney(value: string): string {
  const digits = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/**
 * Reformats a money input in place while keeping the caret after the same number of
 * digits it was after before formatting.
 */
export function maskMoney(input: HTMLInputElement): void {
  const caret = input.selectionStart ?? input.value.length
  const digitsBeforeCaret = input.value.slice(0, caret).replace(/\D/g, '').length
  const formatted = formatMoney(input.value)
  if (formatted === input.value) return
  input.value = formatted
  let position = 0
  let seen = 0
  while (position < formatted.length && seen < digitsBeforeCaret) {
    if (/\d/.test(formatted[position])) seen++
    position++
  }
  input.setSelectionRange(position, position)
}
