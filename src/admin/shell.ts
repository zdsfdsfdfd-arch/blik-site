import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'error'

export interface ShellContextValue {
  /** Shows a short confirmation or error at the bottom of the screen. */
  notify: (message: string, tone?: ToastTone) => void
  /** Re-reads the badge counters in the sidebar after a change. */
  refreshCounters: () => void
}

export const ShellContext = createContext<ShellContextValue | null>(null)

export function useShell(): ShellContextValue {
  const value = useContext(ShellContext)
  if (!value) throw new Error('useShell must be used inside <AdminLayout>')
  return value
}
