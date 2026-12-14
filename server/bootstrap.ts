import type { AppConfig } from './config'
import { DEV_ADMIN_PASSWORD } from './config'
import { openDatabase, type DB } from './db/connection'
import { seedDemoActivity } from './db/demo'
import { runMigrations } from './db/migrate'
import { isCatalogEmpty, seedCatalog } from './db/seed'
import { generatePassword, hashPassword } from './lib/password'
import { countAdmins, upsertAdmin } from './repositories/admins'

export interface BootstrapReport {
  migrations: string[]
  seeded: { tours: number; bookings: number; reviews: number } | null
  createdAdmin: { email: string; password: string; generated: boolean } | null
}

/** Opens the database, applies migrations and fills an empty database with the catalogue and a first admin. */
export async function bootstrapDatabase(config: AppConfig, db: DB = openDatabase(config.databasePath)) {
  const report: BootstrapReport = { migrations: runMigrations(db), seeded: null, createdAdmin: null }

  if (countAdmins(db) === 0) {
    const generated = !config.admin.password && config.isProduction
    const password = config.admin.password ?? (config.isProduction ? generatePassword() : DEV_ADMIN_PASSWORD)
    upsertAdmin(db, { email: config.admin.email, name: config.admin.name, passwordHash: await hashPassword(password) })
    report.createdAdmin = { email: config.admin.email, password, generated }
  }

  if (isCatalogEmpty(db)) {
    const catalog = seedCatalog(db)
    const demo = config.seedDemoData ? seedDemoActivity(db) : { bookings: 0, reviews: 0 }
    report.seeded = { tours: catalog.tours, ...demo }
  }

  return { db, report }
}
