import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { createApp } from '../app'
import { bootstrapDatabase } from '../bootstrap'
import { DEV_ADMIN_PASSWORD, loadConfig } from '../config'
import { openDatabase, type DB } from '../db/connection'

export interface TestServer {
  url: string
  db: DB
  request: (path: string, init?: RequestInit & { json?: unknown; token?: string }) => Promise<Response>
  login: () => Promise<string>
  close: () => Promise<void>
}

/** Starts the API on a random port with a fresh in-memory database. */
export async function startTestServer(options: { demo?: boolean } = {}): Promise<TestServer> {
  const config = {
    ...loadConfig({ NODE_ENV: 'test', SEED_DEMO_DATA: options.demo ? 'true' : 'false', LOG_REQUESTS: 'false' }),
    staticDir: '/nonexistent',
  }
  const { db } = await bootstrapDatabase(config, openDatabase(':memory:'))
  const app = createApp({ db, config })

  const server: Server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance))
  })
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`

  const request: TestServer['request'] = (path, init = {}) => {
    const { json, token, headers, ...rest } = init
    return fetch(`${url}${path}`, {
      ...rest,
      headers: {
        ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    })
  }

  return {
    url,
    db,
    request,
    login: async () => {
      const response = await request('/auth/login', {
        method: 'POST',
        json: { email: config.admin.email, password: DEV_ADMIN_PASSWORD },
      })
      return ((await response.json()) as { token: string }).token
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          db.close()
          resolve()
        })
      }),
  }
}

export function futureDate(days = 90): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
}
