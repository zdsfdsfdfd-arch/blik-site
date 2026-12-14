/**
 * Creates an admin or resets the password of an existing one.
 * Usage: npm run admin:create -- --email anna@plan.travel --password "secret-pass" --name "Анна"
 */
import { parseArgs } from 'node:util'
import { loadConfig } from '../config'
import { openDatabase } from '../db/connection'
import { runMigrations } from '../db/migrate'
import { hashPassword } from '../lib/password'
import { upsertAdmin } from '../repositories/admins'

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    password: { type: 'string' },
    name: { type: 'string', default: 'Администратор PLAN' },
  },
})

if (!values.email || !values.password || values.password.length < 8) {
  console.error('Укажите --email и --password (не короче 8 символов).')
  process.exit(1)
}

const config = loadConfig()
const db = openDatabase(config.databasePath)
runMigrations(db)
const admin = upsertAdmin(db, { email: values.email, name: values.name, passwordHash: await hashPassword(values.password) })
db.close()
console.log(`Готово: ${admin.email} (id ${admin.id}) может входить в админ-панель.`)
