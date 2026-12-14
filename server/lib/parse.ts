import { HttpError } from './http'

/** Reads an optional string field; rejects anything that is not a string. */
export function optionalString(value: unknown, field: string, { min = 0, max = 10_000 } = {}): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') throw new HttpError(400, `Поле «${field}» должно быть строкой.`)
  const trimmed = value.trim()
  if (trimmed.length < min || trimmed.length > max)
    throw new HttpError(400, `Поле «${field}» должно содержать от ${min} до ${max} символов.`)
  return trimmed
}

export function optionalInteger(value: unknown, field: string, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined) return undefined
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (typeof number !== 'number' || !Number.isInteger(number) || number < min || number > max)
    throw new HttpError(400, `Поле «${field}» должно быть целым числом от ${min} до ${max}.`)
  return number
}

export function optionalBoolean(value: unknown, field: string): boolean | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') throw new HttpError(400, `Поле «${field}» должно быть true или false.`)
  return value
}

/** Positive integer route parameter such as :id. */
export function idParam(value: string | string[] | undefined): number {
  const id = Number(value)
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Запись не найдена.')
  return id
}

/** Coerces a JSON body field to a string for the shared form validators. */
export function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

export function requireObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new HttpError(400, 'Ожидается JSON-объект в теле запроса.')
  return body as Record<string, unknown>
}
