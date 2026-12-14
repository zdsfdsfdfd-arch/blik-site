import type { BookingStatus, ReviewStatus } from '../types/api'

export const BOOKING_STATUSES: readonly BookingStatus[] = [
  'new',
  'in_progress',
  'confirmed',
  'completed',
  'cancelled',
]

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  new: 'Новая',
  in_progress: 'В работе',
  confirmed: 'Подтверждена',
  completed: 'Завершена',
  cancelled: 'Отменена',
}

export const REVIEW_STATUSES: readonly ReviewStatus[] = ['pending', 'approved', 'rejected']

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: 'На модерации',
  approved: 'Опубликован',
  rejected: 'Отклонён',
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === 'string' && (BOOKING_STATUSES as readonly string[]).includes(value)
}

export function isReviewStatus(value: unknown): value is ReviewStatus {
  return typeof value === 'string' && (REVIEW_STATUSES as readonly string[]).includes(value)
}
