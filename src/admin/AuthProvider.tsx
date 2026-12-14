import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { apiRequest } from '../lib/api'
import type { LoginResponse } from '../types/api'
import { AuthContext, readStoredSession, storeSession, type AdminSession } from './session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(readStoredSession)

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiRequest<LoginResponse>('/auth/login', { method: 'POST', body: { email, password } })
    storeSession(response)
    setSession(response)
  }, [])

  const logout = useCallback(() => {
    setSession((current) => {
      // Revoke the token on the server too; the UI does not wait for it.
      if (current) apiRequest('/auth/logout', { method: 'POST', token: current.token }).catch(() => undefined)
      return null
    })
    storeSession(null)
  }, [])

  const value = useMemo(() => ({ session, login, logout }), [session, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
