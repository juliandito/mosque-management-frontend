import { useCallback, useEffect, useRef, useState } from 'react'
import type { IManagedUser } from '@/interfaces/user.interfaces'
import { listUsers } from '@/services/users.service'

interface IUsers {
  /** null until the first load succeeds. */
  users: IManagedUser[] | null
  error: string
}

/** The accounts, fetched each time the view is shown. A reload keeps the rows on screen. */
export function useUsers(active: boolean): IUsers & { reload: () => Promise<void> } {
  const [result, setResult] = useState<IUsers>({ users: null, error: '' })
  const requestId = useRef(0)

  const reload = useCallback(async () => {
    const id = ++requestId.current
    try {
      const users = await listUsers()
      if (id === requestId.current) setResult({ users, error: '' })
    } catch (error) {
      if (id !== requestId.current) return
      const message = error instanceof Error ? error.message : 'Kesalahan jaringan.'
      setResult((current) => ({ ...current, error: message }))
    }
  }, [])

  useEffect(() => {
    if (active) void Promise.resolve().then(reload)
  }, [active, reload])

  return { ...result, reload }
}
