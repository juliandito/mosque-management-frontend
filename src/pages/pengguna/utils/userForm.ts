// Validation and wording of the user forms. The limits are the Go API's
// (internal/constants/users.go); the server checks them again.
import type { IManagedUser, INewUser, IUserChange, TUserRole } from '@/interfaces/user.interfaces'
import { isApiError, isUnknownMutationOutcome } from '@/services/auth.service'

const MIN_PASSWORD = 8
/** bcrypt reads at most 72 bytes. */
const MAX_PASSWORD_BYTES = 72
const MAX_TEXT = 255

export const ROLE_LABELS: Record<TUserRole, string> = { admin: 'Admin', staff: 'Staf' }

export const displayName = (user: IManagedUser): string => user.name ?? user.email

/** "Nama (email)", to name an account in a confirmation. */
export const accountLabel = (user: IManagedUser): string =>
  user.name ? `${user.name} (${user.email})` : user.email

export function checkPassword(password: string): string {
  if ([...password].length < MIN_PASSWORD)
    throw new Error(`Kata sandi minimal ${MIN_PASSWORD} karakter.`)
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES)
    throw new Error(`Kata sandi terlalu panjang (maksimal ${MAX_PASSWORD_BYTES} karakter).`)
  return password
}

export function checkNewPassword(password: string, repeated: string): string {
  checkPassword(password)
  if (password !== repeated) throw new Error('Kedua kata sandi tidak sama.')
  return password
}

interface IProfile {
  email: string
  name: string | null
  role: TUserRole
}

function readProfile(data: FormData): IProfile {
  const text = (key: string) => String(data.get(key) ?? '').trim()
  const email = text('email').toLowerCase()
  const name = text('name')
  const role = text('role')
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > MAX_TEXT)
    throw new Error('Email tidak valid.')
  if (name.length > MAX_TEXT) throw new Error(`Nama maksimal ${MAX_TEXT} karakter.`)
  if (role !== 'admin' && role !== 'staff') throw new Error('Pilih peran pengguna.')
  return { email, name: name || null, role }
}

export function readNewUser(data: FormData): INewUser {
  return { ...readProfile(data), password: checkPassword(String(data.get('password') ?? '')) }
}

/** Only the fields that differ from the account, or null when nothing changed. */
export function readUserChange(data: FormData, user: IManagedUser): IUserChange | null {
  const next = readProfile(data)
  const change: IUserChange = {}
  if (next.email !== user.email) change.email = next.email
  if (next.name !== user.name) change.name = next.name
  if (next.role !== user.role) change.role = next.role
  return Object.keys(change).length ? change : null
}

export function userErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.code === 'ALREADY_EXISTS') return 'Email ini sudah dipakai pengguna lain.'
    if (error.code === 'LAST_ADMIN') return 'Harus ada minimal satu admin yang aktif.'
    if (error.code === 'SELF_MODIFICATION')
      return 'Anda tidak dapat mengubah peran, menonaktifkan, atau menghapus akun sendiri.'
    if (error.status === 404) return 'Pengguna ini sudah tidak ada. Daftar dimuat ulang.'
  }
  const message = error instanceof Error ? error.message : 'Terjadi kesalahan.'
  return isUnknownMutationOutcome(error)
    ? `${message} Perubahan mungkin sudah tersimpan. Periksa daftar sebelum mengulangi.`
    : message
}

/** The list on screen may no longer match the server after this failure. */
export function listMayBeStale(error: unknown): boolean {
  return isUnknownMutationOutcome(error) || (isApiError(error) && [404, 409].includes(error.status))
}
