export type TUserRole = 'admin' | 'staff'

/** An account as an admin manages it (Go `/users`). */
export interface IManagedUser {
  id: string
  email: string
  name: string | null
  role: TUserRole
  isActive: boolean
}

export interface INewUser {
  email: string
  name: string | null
  role: TUserRole
  password: string
}

/** The fields an admin may change; absent = unchanged. */
export interface IUserChange {
  email?: string
  name?: string | null
  role?: TUserRole
  is_active?: boolean
  password?: string
}
