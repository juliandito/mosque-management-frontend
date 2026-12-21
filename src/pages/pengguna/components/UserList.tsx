import type { IManagedUser } from '@/interfaces/user.interfaces'
import { displayName, ROLE_LABELS } from '../utils/userForm'

interface IUserListProps {
  users: IManagedUser[]
  selfId: string | undefined
  /** A row action is running. */
  busy: boolean
  onEdit: (user: IManagedUser) => void
  onReset: (user: IManagedUser) => void
  onToggle: (user: IManagedUser) => void
  onDelete: (user: IManagedUser) => void
}

export function UserList({
  users,
  selfId,
  busy,
  onEdit,
  onReset,
  onToggle,
  onDelete,
}: IUserListProps) {
  return (
    <ul className="user-list" aria-label="Daftar pengguna">
      {users.map((user) => {
        const name = displayName(user)
        const isSelf = user.id === selfId
        return (
          <li key={user.id} className="card user-row">
            <div className="user-identity">
              <p className="user-name">
                <strong>{name}</strong>
                <span className={user.role === 'admin' ? 'chip' : 'chip ex'}>
                  {ROLE_LABELS[user.role]}
                </span>
                {isSelf ? <span className="chip in2">Anda</span> : null}
                {user.isActive ? null : <span className="chip out2">Nonaktif</span>}
              </p>
              {user.name ? <p className="muted user-email">{user.email}</p> : null}
            </div>
            <div className="actions user-actions">
              <button
                type="button"
                className="button s"
                aria-label={`Ubah ${name}`}
                onClick={() => onEdit(user)}
              >
                Ubah
              </button>
              <button
                type="button"
                className="button s"
                aria-label={`Atur ulang kata sandi ${name}`}
                onClick={() => onReset(user)}
              >
                Atur ulang kata sandi
              </button>
              {isSelf ? null : (
                <>
                  <button
                    type="button"
                    className="button s"
                    aria-label={`${user.isActive ? 'Nonaktifkan' : 'Aktifkan'} ${name}`}
                    disabled={busy}
                    onClick={() => onToggle(user)}
                  >
                    {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button
                    type="button"
                    className="button s danger"
                    aria-label={`Hapus ${name}`}
                    disabled={busy}
                    onClick={() => onDelete(user)}
                  >
                    Hapus
                  </button>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
