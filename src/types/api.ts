/**
 * Request and response shapes of the PLAN REST API.
 * Shared by the Express server and the React client so both sides agree on the contract.
 */
import type { RegionId, TourSummary } from './index'

export type BookingStatus = 'new' | 'in_progress' | 'confirmed' | 'completed' | 'cancelled'
export type ReviewStatus = 'pending' | 'approved' | 'rejected'
export type ReviewSource = 'seed' | 'site'

export interface ApiErrorBody {
  error: {
    message: string
    /** Field-level validation messages, keyed by the request field name. */
    fields?: Record<string, string>
  }
}

// ---------- Public API ----------

export interface HealthResponse {
  status: 'ok'
  tours: number
  time: string
}

export interface DestinationSummary {
  id: RegionId
  name: string
  tagline: string
  cities: string[]
  photo: string
  alt: string
  tourCount: number
}

export interface TourListResponse {
  tours: TourSummary[]
  total: number
}

export interface BookingRequest {
  name: string
  phone: string
  email: string
  /** Tour slug, or "custom" for a tailor-made route. */
  destination: string
  /** YYYY-MM-DD */
  date: string
  travellers: number
  comment: string
}

export interface BookingCreated {
  id: number
  reference: string
  destination: string
  createdAt: string
}

export interface ReviewRequest {
  name: string
  city: string
  rating: number
  text: string
}

export interface ReviewCreated {
  id: number
  status: ReviewStatus
}

// ---------- Authentication ----------

export interface AdminUser {
  id: number
  email: string
  name: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  token: string
  expiresAt: string
  admin: AdminUser
}

// ---------- Admin API ----------

export interface AdminBooking {
  id: number
  reference: string
  tourSlug: string | null
  tourTitle: string | null
  destination: string
  name: string
  phone: string
  email: string
  travelDate: string
  travellers: number
  comment: string
  status: BookingStatus
  adminNote: string
  createdAt: string
  updatedAt: string
  /** Tour price × travellers; null for tailor-made routes. */
  estimatedValue: number | null
}

export interface BookingEvent {
  id: number
  status: BookingStatus
  note: string
  adminName: string | null
  createdAt: string
}

export interface AdminBookingDetails extends AdminBooking {
  events: BookingEvent[]
}

export interface BookingList {
  items: AdminBooking[]
  total: number
  page: number
  pageSize: number
  /** Number of bookings per status for the current search, plus the overall total. */
  counts: Record<BookingStatus | 'all', number>
}

export interface BookingUpdate {
  status?: BookingStatus
  adminNote?: string
  /** Optional comment stored in the status history together with a status change. */
  note?: string
}

export interface AdminTour extends TourSummary {
  isPublished: boolean
  bookingsCount: number
  updatedAt: string
}

export interface TourUpdate {
  title?: string
  summary?: string
  price?: number
  days?: number
  popularity?: number
  isPublished?: boolean
}

export interface AdminReview {
  id: number
  tourSlug: string
  tourTitle: string
  name: string
  city: string
  rating: number
  text: string
  status: ReviewStatus
  source: ReviewSource
  createdAt: string
  moderatedAt: string | null
}

export interface ReviewList {
  items: AdminReview[]
  counts: Record<ReviewStatus | 'all', number>
}

export interface AdminStats {
  bookings: {
    total: number
    byStatus: Record<BookingStatus, number>
  }
  /** Sum of tour price × travellers for confirmed and completed bookings, in USD. */
  confirmedValue: number
  reviewsPending: number
  tours: {
    published: number
    hidden: number
  }
  /** Bookings created per day for the last 14 days, oldest first. */
  bookingsByDay: { date: string; count: number }[]
  topTours: { slug: string; title: string; count: number }[]
  recentBookings: AdminBooking[]
}
