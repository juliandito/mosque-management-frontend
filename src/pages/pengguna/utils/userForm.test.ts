import { describe, expect, it } from 'vitest'
import type { IManagedUser } from '@/interfaces/user.interfaces'
import { ApiError } from '@/services/auth.service'
import {
  checkNewPassword,
  checkPassword,
  listMayBeStale,
  readNewUser,
  readUserChange,
  userErrorMessage,
} from './userForm'

const user: IManagedUser = {
  id: 'u1',
  email: 'staf@example.test',
  name: 'Staf',
  role: 'staff',
  isActive: true,
}

function form(values: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

describe('user form', () => {
  it('normalises a new user and keeps the password as typed', () => {
    expect(
      readNewUser(
        form({ email: ' Baru@Example.test ', name: ' ', role: 'admin', password: ' spasi 12 ' }),
      ),
    ).toEqual({ email: 'baru@example.test', name: null, role: 'admin', password: ' spasi 12 ' })
  })

  it('refuses a bad email or role', () => {
    const valid = { email: 'a@b.test', name: '', role: 'staff', password: '12345678' }
    expect(() => readNewUser(form({ ...valid, email: 'a b@c' }))).toThrow('Email tidak valid.')
    expect(() => readNewUser(form({ ...valid, role: 'root' }))).toThrow('Pilih peran')
  })

  it('limits passwords to 8 characters and 72 bytes', () => {
    expect(() => checkPassword('1234567')).toThrow('minimal 8')
    expect(checkPassword('12345678')).toBe('12345678')
    expect(checkPassword('x'.repeat(72))).toHaveLength(72)
    expect(() => checkPassword('x'.repeat(73))).toThrow('terlalu panjang')
    expect(() => checkPassword('é'.repeat(37))).toThrow('terlalu panjang')
    expect(() => checkNewPassword('12345678', '12345679')).toThrow('tidak sama')
  })

  it('sends only changed fields', () => {
    const same = { email: user.email, name: 'Staf', role: 'staff' }
    expect(readUserChange(form(same), user)).toBeNull()
    expect(readUserChange(form({ ...same, name: '' }), user)).toEqual({ name: null })
    expect(readUserChange(form({ ...same, role: 'admin' }), user)).toEqual({ role: 'admin' })
  })

  it('explains API refusals and uncertain outcomes', () => {
    expect(userErrorMessage(new ApiError('x', 409, 'ALREADY_EXISTS'))).toContain('sudah dipakai')
    expect(userErrorMessage(new ApiError('x', 409, 'LAST_ADMIN'))).toContain('satu admin')
    expect(userErrorMessage(new ApiError('x', 409, 'SELF_MODIFICATION'))).toContain('akun sendiri')
    expect(userErrorMessage(new ApiError('Gagal.', 500, ''))).toContain('mungkin sudah tersimpan')
    expect(userErrorMessage(new Error('Email tidak valid.'))).toBe('Email tidak valid.')
    expect(listMayBeStale(new ApiError('x', 500, ''))).toBe(true)
    expect(listMayBeStale(new ApiError('x', 400, 'VALIDATION_ERROR'))).toBe(false)
  })
})
