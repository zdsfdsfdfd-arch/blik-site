/**
 * Form validation shared by the React forms and the API server,
 * so a visitor sees exactly the messages the server would return.
 */
import { todayISO } from './format'

export interface BookingValues {
  name: string
  phone: string
  email: string
  /** Tour slug, or "custom" for a tailor-made route. */
  destination: string
  date: string
  travellers: string
  comment: string
}

export type BookingErrors = Partial<Record<keyof BookingValues, string>>

export interface ReviewValues {
  name: string
  city: string
  rating: string
  text: string
}

export type ReviewErrors = Partial<Record<keyof ReviewValues, string>>

interface DateOptions {
  /** Earliest allowed travel date as YYYY-MM-DD. Defaults to today in local time. */
  today?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^\+?[0-9()\s-]{10,20}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export const LIMITS = {
  name: 60,
  email: 254,
  comment: 600,
  reviewText: { min: 20, max: 1000 },
} as const

export function validateBooking(values: BookingValues, options: DateOptions = {}): BookingErrors {
  const errors: BookingErrors = {}
  const name = values.name.trim()
  const phone = values.phone.trim()
  const email = values.email.trim()
  const today = options.today ?? todayISO()

  if (name.length < 2) errors.name = 'Введите имя — минимум 2 символа.'
  else if (name.length > LIMITS.name) errors.name = 'Имя слишком длинное.'

  if (!phone) errors.phone = 'Укажите телефон для связи.'
  else if (!PHONE_RE.test(phone) || phone.replace(/\D/g, '').length < 10)
    errors.phone = 'Введите корректный номер, например +7 900 000-00-00.'

  if (!email) errors.email = 'Укажите email.'
  else if (email.length > LIMITS.email || !EMAIL_RE.test(email)) errors.email = 'Введите корректный email.'

  if (!values.destination) errors.destination = 'Выберите направление.'

  if (!values.date) errors.date = 'Выберите дату поездки.'
  else if (!DATE_RE.test(values.date) || Number.isNaN(new Date(values.date).getTime()))
    errors.date = 'Некорректная дата.'
  else if (values.date < today) errors.date = 'Дата не может быть в прошлом.'

  const travellers = Number(values.travellers)
  if (!values.travellers || !Number.isInteger(travellers) || travellers < 1 || travellers > 20)
    errors.travellers = 'Укажите от 1 до 20 путешественников.'

  if (values.comment.length > LIMITS.comment) errors.comment = 'Комментарий — до 600 символов.'

  return errors
}

export function validateReview(values: ReviewValues): ReviewErrors {
  const errors: ReviewErrors = {}
  const name = values.name.trim()
  const city = values.city.trim()
  const text = values.text.trim()
  const rating = Number(values.rating)

  if (name.length < 2) errors.name = 'Введите имя — минимум 2 символа.'
  else if (name.length > LIMITS.name) errors.name = 'Имя слишком длинное.'

  if (city.length < 2) errors.city = 'Укажите город.'
  else if (city.length > LIMITS.name) errors.city = 'Название города слишком длинное.'

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Поставьте оценку от 1 до 5.'

  if (text.length < LIMITS.reviewText.min)
    errors.text = `Расскажите чуть подробнее — минимум ${LIMITS.reviewText.min} символов.`
  else if (text.length > LIMITS.reviewText.max) errors.text = `Отзыв — до ${LIMITS.reviewText.max} символов.`

  return errors
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0
}
