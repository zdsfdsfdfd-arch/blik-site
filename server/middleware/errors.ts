import type { ErrorRequestHandler, RequestHandler } from 'express'
import type { ApiErrorBody } from '../../src/types/api'
import { HttpError } from '../lib/http'

export const apiNotFound: RequestHandler = () => {
  throw new HttpError(404, 'Такого метода API нет.')
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }

  let status = 500
  let body: ApiErrorBody = { error: { message: 'Внутренняя ошибка сервера.' } }

  if (error instanceof HttpError) {
    status = error.status
    body = { error: { message: error.message, ...(error.fields ? { fields: error.fields } : {}) } }
  } else if (error?.type === 'entity.parse.failed') {
    status = 400
    body = { error: { message: 'Некорректный JSON в теле запроса.' } }
  } else if (error?.type === 'entity.too.large') {
    status = 413
    body = { error: { message: 'Слишком большой запрос.' } }
  } else {
    console.error(error)
  }

  res.status(status).json(body)
}

export const requestLogger: RequestHandler = (req, res, next) => {
  const started = performance.now()
  res.on('finish', () => {
    const ms = Math.round(performance.now() - started)
    console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${ms} мс)`)
  })
  next()
}
