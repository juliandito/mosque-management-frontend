// "Pengguna": an admin manages the accounts. PortalLayout mounts it for admins only, so the
// list is dropped on sign-out and never requested for anyone else.
import { useState } from 'react'
import type { ISectionProps } from '@/constants/ViewConstants'
import type { IManagedUser } from '@/interfaces/user.interfaces'
import { createUser, deleteUser, updateUser } from '@/services/users.service'
import { useAuthStore } from '@/store/useAuthStore'
import { confirmAction, type IConfirmOptions } from '@/store/useConfirmStore'
import { showToast } from '@/store/useToastStore'
import { PasswordField } from './components/PasswordField'
import { ProfileFields } from './components/ProfileFields'
import { UserFormDialog } from './components/UserFormDialog'
import { UserList } from './components/UserList'
import { useUsers } from './hooks/useUsers'
import {
  accountLabel,
  checkNewPassword,
  listMayBeStale,
  readNewUser,
  readUserChange,
  userErrorMessage,
} from './utils/userForm'

type TOpenDialog = { kind: 'create' } | { kind: 'edit' | 'reset'; user: IManagedUser } | null

export function PenggunaSection({ hidden }: ISectionProps) {
  const selfId = useAuthStore((state) => state.user?.id)
  const logout = useAuthStore((state) => state.logout)
  const reloadProfile = useAuthStore((state) => state.reloadProfile)
  const { users, error, reload } = useUsers(!hidden)
  const [dialog, setDialog] = useState<TOpenDialog>(null)
  const [busy, setBusy] = useState(false)
  const close = () => setDialog(null)

  /** Runs one write, then refreshes the list. Rethrows, so a dialog can show the failure. */
  const write = async (action: () => Promise<void>, success: string) => {
    try {
      await action()
    } catch (failure) {
      if (listMayBeStale(failure)) void reload()
      throw failure
    }
    close()
    showToast(success, { kind: 'success' })
    await reload()
  }

  const confirmAndWrite = async (
    question: IConfirmOptions,
    action: () => Promise<void>,
    success: string,
  ) => {
    if (busy || !(await confirmAction(question))) return
    setBusy(true)
    try {
      await write(action, success)
    } catch (failure) {
      showToast(userErrorMessage(failure), { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const create = async (data: FormData) => {
    const user = readNewUser(data)
    await write(() => createUser(user), `Pengguna ${user.email} ditambahkan.`)
  }

  const edit = async (data: FormData, user: IManagedUser) => {
    const change = readUserChange(data, user)
    if (!change) return close()
    await write(() => updateUser(user.id, change), 'Perubahan pengguna disimpan.')
    // The header shows your own email.
    if (user.id === selfId) await reloadProfile().catch(() => undefined)
  }

  const reset = async (data: FormData, user: IManagedUser) => {
    const password = checkNewPassword(
      String(data.get('password') ?? ''),
      String(data.get('password-repeat') ?? ''),
    )
    if (user.id !== selfId) {
      await write(
        () => updateUser(user.id, { password }),
        `Kata sandi ${accountLabel(user)} telah diatur ulang.`,
      )
      return
    }
    // The server has ended this session too: sign out here instead of failing on the next read.
    await updateUser(user.id, { password })
    await logout().catch(() => undefined)
    showToast('Kata sandi diubah. Silakan masuk kembali dengan kata sandi baru.', {
      kind: 'success',
    })
  }

  const toggle = (user: IManagedUser) =>
    confirmAndWrite(
      user.isActive
        ? {
            title: 'Nonaktifkan pengguna?',
            message: `${accountLabel(user)} langsung keluar dari semua perangkat dan tidak dapat masuk sampai diaktifkan kembali.`,
            confirmLabel: 'Nonaktifkan',
            tone: 'danger',
          }
        : {
            title: 'Aktifkan pengguna?',
            message: `${accountLabel(user)} dapat masuk kembali dengan kata sandinya.`,
            confirmLabel: 'Aktifkan',
          },
      () => updateUser(user.id, { is_active: !user.isActive }),
      user.isActive ? 'Pengguna dinonaktifkan.' : 'Pengguna diaktifkan.',
    )

  const remove = (user: IManagedUser) =>
    confirmAndWrite(
      {
        title: 'Hapus pengguna?',
        message: `Akun ${accountLabel(user)} akan dihapus secara permanen dan langsung keluar dari semua perangkat. Tindakan ini tidak dapat dibatalkan.`,
        confirmLabel: 'Hapus',
        tone: 'danger',
      },
      () => deleteUser(user.id),
      'Pengguna dihapus.',
    )

  return (
    <section id="pengguna" aria-labelledby="pengguna-title" hidden={hidden}>
      <div className="section-heading">
        <h2 id="pengguna-title">Pengguna</h2>
        <button type="button" className="button s" onClick={() => setDialog({ kind: 'create' })}>
          + Tambah pengguna
        </button>
      </div>
      {error ? (
        <div className="card user-load-error" role="alert">
          <p>Daftar pengguna tidak dapat dimuat. {error}</p>
          <button type="button" className="button s" onClick={() => void reload()}>
            Coba lagi
          </button>
        </div>
      ) : null}
      {users?.length ? (
        <UserList
          users={users}
          selfId={selfId}
          busy={busy}
          onEdit={(user) => setDialog({ kind: 'edit', user })}
          onReset={(user) => setDialog({ kind: 'reset', user })}
          onToggle={(user) => void toggle(user)}
          onDelete={(user) => void remove(user)}
        />
      ) : error ? null : (
        <p className="muted" role="status">
          {users ? 'Belum ada pengguna.' : 'Memuat pengguna…'}
        </p>
      )}

      {dialog?.kind === 'create' ? (
        <UserFormDialog
          title="Tambah pengguna"
          submitLabel="Tambah"
          onClose={close}
          onSubmit={create}
        >
          <ProfileFields />
          <PasswordField label="Kata sandi" />
        </UserFormDialog>
      ) : null}
      {dialog?.kind === 'edit' ? (
        <UserFormDialog
          title="Ubah pengguna"
          submitLabel="Simpan"
          onClose={close}
          onSubmit={(data) => edit(data, dialog.user)}
        >
          <ProfileFields user={dialog.user} isSelf={dialog.user.id === selfId} />
        </UserFormDialog>
      ) : null}
      {dialog?.kind === 'reset' ? (
        <UserFormDialog
          title="Atur ulang kata sandi"
          submitLabel="Simpan kata sandi"
          onClose={close}
          onSubmit={(data) => reset(data, dialog.user)}
        >
          <p className="muted user-hint">
            {dialog.user.id === selfId
              ? 'Anda akan keluar dari semua perangkat dan harus masuk kembali.'
              : `${accountLabel(dialog.user)} akan keluar dari semua perangkat. Sampaikan kata sandi baru ini kepada pengguna.`}
          </p>
          <PasswordField label="Kata sandi baru" repeated />
        </UserFormDialog>
      ) : null}
    </section>
  )
}
