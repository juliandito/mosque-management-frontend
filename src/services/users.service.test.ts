import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const apiRequest = vi.hoisted(() => vi.fn())
vi.mock('./session', () => ({ apiRequest }))
import { listUsers, parseManagedUser, updateUser } from './users.service'

const row = (id: string) => ({ id, email: `${id}@example.test`, role: 'staff', is_active: true })

beforeEach(() => apiRequest.mockReset())
afterEach(() => vi.clearAllMocks())

describe('users service', () => {
  it('reads every page with the session', async () => {
    apiRequest
      .mockResolvedValueOnce(Array.from({ length: 100 }, (_, index) => row(`u${index}`)))
      .mockResolvedValueOnce([row('last')])
    const users = await listUsers()
    expect(users).toHaveLength(101)
    expect(users.at(-1)).toEqual({
      id: 'last',
      email: 'last@example.test',
      name: null,
      role: 'staff',
      isActive: true,
    })
    expect(
      apiRequest.mock.calls.map(([path]) => new URLSearchParams(path.split('?')[1]).get('page')),
    ).toEqual(['1', '2'])
    expect(apiRequest.mock.calls.every(([, , authenticated]) => authenticated === true)).toBe(true)
  })

  it('refuses malformed accounts', () => {
    expect(() => parseManagedUser({ ...row('a'), role: 'root' })).toThrow('tidak valid')
    expect(() => parseManagedUser({ ...row('a'), is_active: undefined })).toThrow('tidak valid')
  })

  it('patches one account by encoded id', async () => {
    apiRequest.mockResolvedValue({})
    await updateUser('a/b', { is_active: false })
    expect(apiRequest).toHaveBeenCalledWith(
      '/users/a%2Fb',
      { method: 'PATCH', body: '{"is_active":false}' },
      true,
    )
  })
})
