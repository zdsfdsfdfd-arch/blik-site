import type { RequestHandler, Response } from 'express'
import type { AdminUser } from '../../src/types/api'
import type { DB } from '../db/connection'
import { HttpError } from '../lib/http'
import { findSessionAdmin } from '../repositories/admins'

export function bearerToken(header: string | undefined): string | undefined {
  const match = header?.match(/^Bearer\s+(\S+)$/i)
  return match?.[1]
}

/** Lets the request through only with a valid, unexpired admin session token. */
export function requireAdmin(db: DB): RequestHandler {
  return (req, res, next) => {
    const token = bearerToken(req.get('authorization'))
    const admin = token ? findSessionAdmin(db, token) : undefined
    if (!token || !admin) throw new HttpError(401, 'Требуется вход в админ-панель.')
    res.locals.admin = admin
    res.locals.token = token
    next()
  }
}

export function currentAdmin(res: Response): AdminUser {
  return res.locals.admin as AdminUser
}
