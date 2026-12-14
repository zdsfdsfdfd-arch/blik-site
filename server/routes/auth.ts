import { Router } from 'express'
import type { AdminUser, LoginResponse } from '../../src/types/api'
import type { AppConfig } from '../config'
import type { DB } from '../db/connection'
import { HttpError } from '../lib/http'
import { asText, requireObject } from '../lib/parse'
import { DUMMY_HASH_PROMISE, verifyPassword } from '../lib/password'
import { currentAdmin, requireAdmin } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { createSession, deleteSession, findAdminByEmail, purgeExpiredSessions, recordLogin } from '../repositories/admins'

export function authRouter(db: DB, config: AppConfig): Router {
  const router = Router()

  // Brute-force protection: 10 attempts per IP every 15 minutes.
  router.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 10 }), async (req, res) => {
    const body = requireObject(req.body)
    const email = asText(body.email).trim()
    const password = asText(body.password)
    if (!email || !password) throw new HttpError(400, 'Введите email и пароль.')

    const admin = findAdminByEmail(db, email)
    // Verify against a dummy hash for unknown emails so response time does not reveal which emails exist.
    const valid = await verifyPassword(password, admin?.passwordHash ?? (await DUMMY_HASH_PROMISE))
    if (!admin || !valid) throw new HttpError(401, 'Неверный email или пароль.')

    purgeExpiredSessions(db)
    const session = createSession(db, admin.id, config.sessionTtlHours * 3_600_000)
    recordLogin(db, admin.id)

    const response: LoginResponse = {
      token: session.token,
      expiresAt: session.expiresAt,
      admin: { id: admin.id, email: admin.email, name: admin.name },
    }
    res.json(response)
  })

  router.get('/me', requireAdmin(db), (_req, res) => {
    const body: { admin: AdminUser } = { admin: currentAdmin(res) }
    res.json(body)
  })

  router.post('/logout', requireAdmin(db), (_req, res) => {
    deleteSession(db, res.locals.token as string)
    res.status(204).end()
  })

  return router
}
