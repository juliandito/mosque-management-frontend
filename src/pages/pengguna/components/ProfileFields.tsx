import type { IManagedUser } from '@/interfaces/user.interfaces'
import { ROLE_LABELS } from '../utils/userForm'

/** Name, email and role. Your own role is fixed, so an admin cannot lock themselves out. */
export function ProfileFields({ user, isSelf = false }: { user?: IManagedUser; isSelf?: boolean }) {
  return (
    <>
      <label>
        Nama (opsional)
        <input name="name" type="text" autoComplete="off" defaultValue={user?.name ?? ''} />
      </label>
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="off"
          defaultValue={user?.email ?? ''}
          required
        />
      </label>
      {isSelf && user ? (
        <>
          <input type="hidden" name="role" value={user.role} />
          <p className="muted user-hint">Peran akun Anda sendiri tidak dapat diubah.</p>
        </>
      ) : (
        <>
          <label>
            Peran
            <select
              name="role"
              defaultValue={user?.role ?? 'staff'}
              aria-describedby="user-role-hint"
            >
              <option value="staff">{ROLE_LABELS.staff}</option>
              <option value="admin">{ROLE_LABELS.admin}</option>
            </select>
          </label>
          <p id="user-role-hint" className="muted user-hint">
            Staf mengelola konten dan transaksi. Admin juga mengubah pengaturan dan pengguna.
            {user ? ' Jika peran diubah, pengguna harus masuk kembali.' : ''}
          </p>
        </>
      )}
    </>
  )
}
