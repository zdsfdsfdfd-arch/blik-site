import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

export type DB = Database.Database

/** Opens (or creates) the SQLite database and registers the helper SQL functions. */
export function openDatabase(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')

  // SQLite's built-in lower() only folds ASCII; Russian names and countries need full Unicode.
  db.function('ulower', { deterministic: true }, (value: unknown) =>
    typeof value === 'string' ? value.toLocaleLowerCase('ru-RU') : value,
  )
  // Lets staff find a booking by phone however the number was formatted.
  db.function('digits', { deterministic: true }, (value: unknown) =>
    typeof value === 'string' ? value.replace(/\D/g, '') : value,
  )

  return db
}

/** Current time in the same ISO format the schema uses for its defaults. */
export function nowISO(): string {
  return new Date().toISOString()
}
