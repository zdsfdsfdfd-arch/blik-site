import type { ApiErrorBody } from '../types/api'

/** False in the static GitHub Pages build, where there is no server to talk to. */
export const API_ENABLED = import.meta.env.VITE_STATIC_DEMO !== 'true'

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number
  readonly fields?: Record<string, string>

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Admin session token sent as a Bearer header. */
  token?: string | null
  signal?: AbortSignal
  timeoutMs?: number
}

/** Calls /api{path} and returns the parsed JSON, or throws ApiError with a message ready to show. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, signal, timeoutMs = 20_000 } = options
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), timeoutMs)
  const onAbort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort, { once: true })

  let response: Response
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    const timedOut = controller.signal.reason instanceof DOMException && controller.signal.reason.name === 'TimeoutError'
    throw new ApiError(0, timedOut ? 'Сервер не отвечает. Попробуйте ещё раз.' : 'Нет связи с сервером. Проверьте подключение.')
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }

  if (response.status === 204) return undefined as T

  const data = (await response.json().catch(() => null)) as unknown
  if (!response.ok) {
    const error = (data as ApiErrorBody | null)?.error
    throw new ApiError(response.status, error?.message ?? `Ошибка сервера (${response.status}).`, error?.fields)
  }
  return data as T
}
