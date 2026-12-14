import { useCallback, useEffect, useState } from 'react'
import { ApiError, apiRequest } from '../lib/api'
import { useAdminAuth } from './session'

interface QueryState<T> {
  key: string
  data?: T
  error?: string
}

/**
 * Loads an admin API resource and reloads it when the path changes or reload() is called.
 * While a new request runs the previous data stays on screen, so filters never flash empty.
 */
export function useAdminQuery<T>(path: string | null) {
  const { session, logout } = useAdminAuth()
  const token = session?.token
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<QueryState<T>>({ key: '' })
  const key = `${path}#${version}`

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    apiRequest<T>(path, { token, signal: controller.signal })
      .then((data) => setState({ key, data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401) {
          logout()
          return
        }
        setState((previous) => ({ key, data: previous.data, error: error instanceof Error ? error.message : 'Ошибка' }))
      })
    return () => controller.abort()
  }, [key, path, token, logout])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  const loading = path !== null && state.key !== key

  return { data: state.data, error: loading ? undefined : state.error, loading, reload }
}
