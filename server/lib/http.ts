/** An error that maps directly to an HTTP response. */
export class HttpError extends Error {
  readonly status: number
  readonly fields?: Record<string, string>

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

export const notFound = (message = 'Не найдено.') => new HttpError(404, message)

export const validationError = (fields: Record<string, string>) =>
  new HttpError(400, 'Проверьте правильность заполнения полей.', fields)
