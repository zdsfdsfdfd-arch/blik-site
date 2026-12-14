import { apiRequest } from '../lib/api'
import type {
  AdminBookingDetails,
  AdminReview,
  AdminTour,
  BookingUpdate,
  ReviewStatus,
  TourUpdate,
} from '../types/api'

/** Mutations of the admin API; reads go through useAdminQuery. */
export const adminApi = {
  updateBooking: (token: string, id: number, update: BookingUpdate) =>
    apiRequest<AdminBookingDetails>(`/admin/bookings/${id}`, { method: 'PATCH', token, body: update }),

  deleteBooking: (token: string, id: number) =>
    apiRequest<void>(`/admin/bookings/${id}`, { method: 'DELETE', token }),

  updateTour: (token: string, slug: string, update: TourUpdate) =>
    apiRequest<{ tour: AdminTour }>(`/admin/tours/${encodeURIComponent(slug)}`, { method: 'PATCH', token, body: update }),

  moderateReview: (token: string, id: number, status: ReviewStatus) =>
    apiRequest<{ review: AdminReview }>(`/admin/reviews/${id}`, { method: 'PATCH', token, body: { status } }),

  deleteReview: (token: string, id: number) =>
    apiRequest<void>(`/admin/reviews/${id}`, { method: 'DELETE', token }),
}
