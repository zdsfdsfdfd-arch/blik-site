import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express, { type Express } from 'express'
import type { AppConfig } from './config'
import type { DB } from './db/connection'
import { requireAdmin } from './middleware/auth'
import { apiNotFound, errorHandler, requestLogger } from './middleware/errors'
import { cors, noStore, securityHeaders } from './middleware/security'
import { adminRouter } from './routes/admin'
import { authRouter } from './routes/auth'
import { publicRouter } from './routes/public'

interface AppOptions {
  db: DB
  config: AppConfig
}

/** Builds the Express application. Kept free of I/O side effects so tests can create it with an in-memory database. */
export function createApp({ db, config }: AppOptions): Express {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxy)

  app.use(securityHeaders)
  if (config.logRequests) app.use('/api', requestLogger)
  app.use('/api', cors(config.corsOrigins), express.json({ limit: '20kb' }))

  app.use('/api', publicRouter(db))
  app.use('/api/auth', noStore, authRouter(db, config))
  app.use('/api/admin', noStore, requireAdmin(db), adminRouter(db))
  app.use('/api', apiNotFound)

  // In production the same server hands out the built React app; every other path gets index.html
  // so client-side routes like /tours/bali-experience work on reload.
  const indexHtml = join(config.staticDir, 'index.html')
  if (existsSync(indexHtml)) {
    app.use('/assets', express.static(join(config.staticDir, 'assets'), { immutable: true, maxAge: '1y' }))
    // A missing hashed asset must be a 404, not the HTML page (which would break as a script).
    app.use('/assets', (_req, res) => {
      res.status(404).end()
    })
    app.use(express.static(config.staticDir, { index: false, maxAge: '1h' }))
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next()
      res.setHeader('Cache-Control', 'no-cache')
      res.sendFile(indexHtml)
    })
  }

  app.use(errorHandler)
  return app
}
