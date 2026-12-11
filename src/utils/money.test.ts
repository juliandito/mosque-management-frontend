import { describe, expect, it } from 'vitest'
import { formatMoney, maskMoney } from './money'

describe('rupiah input mask', () => {
  it('groups digits with dots and strips other characters and leading zeros', () => {
    expect(formatMoney('1500000')).toBe('1.500.000')
    expect(formatMoney('Rp 0012.500,-')).toBe('12.500')
    expect(formatMoney('')).toBe('')
  })

  it('keeps the caret after the same digit when reformatting', () => {
    const input = document.createElement('input')
    document.body.append(input)
    input.value = '12345'
    input.setSelectionRange(3, 3) // after "123"
    maskMoney(input)
    expect(input.value).toBe('12.345')
    expect(input.selectionStart).toBe(4) // after "12.3"
    input.remove()
  })
})
