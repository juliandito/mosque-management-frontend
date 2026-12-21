import type { TAuthStatus } from '@/interfaces/auth.interfaces'

/** Stands in for an admin-only view opened by anyone else (e.g. from a bookmark). */
export function AdminOnlyNotice({
  id,
  hidden,
  status,
}: {
  id: string
  hidden: boolean
  status: TAuthStatus
}) {
  return (
    <section id={id} hidden={hidden}>
      <p className="card" role="status">
        {status === 'signing-in'
          ? 'Memeriksa akun…'
          : `Halaman ini khusus admin.${status === 'signed-out' ? ' Silakan masuk dengan akun admin.' : ''}`}
      </p>
    </section>
  )
}
