export interface ITokens {
  accessToken: string
  refreshToken: string
  /** Epoch ms when the access token expires. */
  expiresAt: number
}

export interface ICurrentUser {
  id: string
  email: string | null
  /** 'admin' | 'staff' on the Go backend; kept loose because the server owns the value. */
  role: unknown
}

export type TAuthStatus = 'signed-out' | 'signing-in' | 'signed-in'

export interface IAuthState {
  status: TAuthStatus
  user: ICurrentUser | null
  notice: string
}

export type TPermissionAction = 'create' | 'read' | 'update' | 'delete'
export type TPermissionAccess = 'none' | 'partial' | 'full'

export interface IEffectivePermission {
  access: TPermissionAccess
  fields?: string[]
}

export type TEffectivePermissions = Record<
  string,
  Partial<Record<TPermissionAction, IEffectivePermission>>
>
