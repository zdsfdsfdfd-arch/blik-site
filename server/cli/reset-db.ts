/** Deletes the database file and recreates it with the catalogue, demo data and the first admin. */
import { rmSync } from 'node:fs'
import { bootstrapDatabase } from '../bootstrap'
import { loadConfig } from '../config'

const config = loadConfig()
for (const suffix of ['', '-wal', '-shm']) rmSync(`${config.databasePath}${suffix}`, { force: true })

const { db, report } = await bootstrapDatabase(config)
db.close()

console.log(`База данных пересоздана: ${config.databasePath}`)
if (report.seeded) console.log(`Туров: ${report.seeded.tours}, заявок: ${report.seeded.bookings}, отзывов: ${report.seeded.reviews}`)
if (report.createdAdmin) console.log(`Администратор: ${report.createdAdmin.email} / ${report.createdAdmin.password}`)
