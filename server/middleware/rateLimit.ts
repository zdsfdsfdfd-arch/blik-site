import type { RequestHandler } from 'express'
import { HttpError } from '../lib/http'

interface Options {
  /** Length of the window in milliseconds. */
  windowMs: number
  /** Requests allowed per client IP within one window. */
  max: number
}

/** Small in-memory fixed-window limiter: enough for one server instance. */
export function rateLimit({ windowMs, max }: Options): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>()

  return (req, res, next) => {
    const now = Date.now()
    if (hits.size > 10_000) {
      for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key)
    }

    const key = req.ip ?? 'unknown'
    let entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs }
      hits.set(key, entry)
    }
    entry.count += 1

    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)))
      throw new HttpError(429, 'Слишком много запросов. Попробуйте через несколько минут.')
    }
    next()
  }
}
