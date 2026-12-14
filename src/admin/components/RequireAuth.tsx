import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAdminAuth } from '../session'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session } = useAdminAuth()
  const location = useLocation()
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />
  return children
}
