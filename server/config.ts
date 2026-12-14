import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url))

/** Password of the first admin in local development when ADMIN_PASSWORD is not set. */
export const DEV_ADMIN_PASSWORD = 'plan-admin-2026'

export interface AppConfig {
  port: number
  isProduction: boolean
  databasePath: string
  /** Built frontend served by the API server in production. */
  staticDir: string
  /** Origins allowed to call the API from a browser on another domain (e.g. GitHub Pages). */
  corsOrigins: string[]
  trustProxy: boolean | number | string
  sessionTtlHours: number
  seedDemoData: boolean
  logRequests: boolean
  admin: {
    email: string
    name: string
    password: string | undefined
  }
}

function parseTrustProxy(value: string | undefined, isProduction: boolean): AppConfig['trustProxy'] {
  if (value === undefined) return isProduction ? 1 : false
  if (value === 'true') return true
  if (value === 'false') return false
  return /^\d+$/.test(value) ? Number(value) : value
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const isProduction = env.NODE_ENV === 'production'
  return {
    port: Number(env.PORT ?? 3001),
    isProduction,
    databasePath: resolve(PROJECT_ROOT, env.DATABASE_PATH ?? 'data/plan.sqlite'),
    staticDir: resolve(PROJECT_ROOT, 'dist'),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    trustProxy: parseTrustProxy(env.TRUST_PROXY, isProduction),
    sessionTtlHours: Number(env.SESSION_TTL_HOURS ?? 12),
    seedDemoData: env.SEED_DEMO_DATA !== 'false',
    logRequests: env.LOG_REQUESTS ? env.LOG_REQUESTS === 'true' : !isProduction,
    admin: {
      email: env.ADMIN_EMAIL ?? 'admin@plan.travel',
      name: env.ADMIN_NAME ?? 'Администратор PLAN',
      password: env.ADMIN_PASSWORD || undefined,
    },
  }
}
