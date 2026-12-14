import { isAbsolute, relative } from 'node:path'
import { createApp } from './app'
import { bootstrapDatabase } from './bootstrap'
import { loadConfig } from './config'

const config = loadConfig()
const { db, report } = await bootstrapDatabase(config)

const relativePath = relative(process.cwd(), config.databasePath)
const dbLabel = relativePath && !relativePath.startsWith('..') && !isAbsolute(relativePath) ? relativePath : config.databasePath
if (report.migrations.length) console.log(`База данных ${dbLabel}: применены миграции ${report.migrations.join(', ')}`)
if (report.seeded) {
  const { tours, bookings, reviews } = report.seeded
  console.log(`Каталог загружен: ${tours} туров; демо-данные: ${bookings} заявок, ${reviews} отзывов на модерации`)
}
if (report.createdAdmin) {
  const { email, password, generated } = report.createdAdmin
  console.log(`Создан администратор ${email}${config.admin.password ? '' : ` с паролем ${password}`}`)
  if (generated) console.warn('Пароль сгенерирован автоматически: задайте ADMIN_PASSWORD, чтобы управлять им самостоятельно.')
}

const app = createApp({ db, config })
const server = app.listen(config.port, () => {
  console.log(`API PLAN запущен: http://localhost:${config.port}/api/health`)
  if (!config.isProduction) console.log('Сайт в режиме разработки: http://localhost:5173 · админ-панель: http://localhost:5173/admin')
})

function shutdown() {
  server.close(() => {
    db.close()
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
