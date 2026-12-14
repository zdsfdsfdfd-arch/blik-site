import { createHash, randomBytes } from 'node:crypto'
import type { AdminUser } from '../../src/types/api'
import type { DB } from '../db/connection'
import { nowISO } from '../db/connection'

interface AdminRecord extends AdminUser {
  passwordHash: string
}

export function countAdmins(db: DB): number {
  return (db.prepare('SELECT COUNT(*) AS count FROM admins').get() as { count: number }).count
}

export function findAdminByEmail(db: DB, email: string): AdminRecord | undefined {
  return db
    .prepare('SELECT id, email, name, password_hash AS passwordHash FROM admins WHERE email = ?')
    .get(email.trim()) as AdminRecord | undefined
}

/** Creates the admin, or replaces the name and password of an existing one with the same email. */
export function upsertAdmin(db: DB, admin: { email: string; name: string; passwordHash: string }): AdminUser {
  return db
    .prepare(
      `INSERT INTO admins (email, name, password_hash) VALUES (@email, @name, @passwordHash)
       ON CONFLICT (email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash
       RETURNING id, email, name`,
    )
    .get({ ...admin, email: admin.email.trim() }) as AdminUser
}

export function recordLogin(db: DB, adminId: number): void {
  db.prepare('UPDATE admins SET last_login_at = ? WHERE id = ?').run(nowISO(), adminId)
}

// ---------- Sessions ----------

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function createSession(db: DB, adminId: number, ttlMs: number): { token: string; expiresAt: string } {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + ttlMs).toISOString()
  db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(hashToken(token), adminId, expiresAt)
  return { token, expiresAt }
}

export function findSessionAdmin(db: DB, token: string): AdminUser | undefined {
  return db
    .prepare(
      `SELECT a.id, a.email, a.name
       FROM sessions s
       JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), nowISO()) as AdminUser | undefined
}

export function deleteSession(db: DB, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
}

export function purgeExpiredSessions(db: DB): number {
  return db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowISO()).changes
}
