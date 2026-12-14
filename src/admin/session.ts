import { createContext, useContext } from 'react'
import type { AdminUser, LoginResponse } from '../types/api'

const STORAGE_KEY = 'plan.admin.session'

export interface AdminSession {
  token: string
  expiresAt: string
  admin: AdminUser
}

export interface AuthContextValue {
  session: AdminSession | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAdminAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAdminAuth must be used inside <AuthProvider>')
  return value
}

/** The signed-in admin's token; only call below <RequireAuth>. */
export function useAdminToken(): string {
  return useAdminAuth().session?.token ?? ''
}

export function readStoredSession(): AdminSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as AdminSession
    return new Date(session.expiresAt).getTime() > Date.now() ? session : null
  } catch {
    return null
  }
}

export function storeSession(session: LoginResponse | null): void {
  try {
    if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Private mode or blocked storage: the session simply lasts until the tab closes.
  }
}
