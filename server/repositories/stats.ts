import type { AdminBooking, AdminStats, BookingStatus } from '../../src/types/api'
import { BOOKING_STATUSES } from '../../src/lib/statuses'
import type { DB } from '../db/connection'
import { BOOKING_SELECT } from './bookings'

const CHART_DAYS = 14

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function getDashboardStats(db: DB, now = new Date()): AdminStats {
  const byStatus = Object.fromEntries(BOOKING_STATUSES.map((status) => [status, 0])) as Record<BookingStatus, number>
  const statusRows = db.prepare('SELECT status, COUNT(*) AS count FROM bookings GROUP BY status').all() as {
    status: BookingStatus
    count: number
  }[]
  for (const row of statusRows) byStatus[row.status] = row.count

  const { confirmedValue } = db
    .prepare(
      `SELECT COALESCE(SUM(t.price * b.travellers), 0) AS confirmedValue
       FROM bookings b JOIN tours t ON t.id = b.tour_id
       WHERE b.status IN ('confirmed', 'completed')`,
    )
    .get() as { confirmedValue: number }

  const { reviewsPending } = db
    .prepare(`SELECT COUNT(*) AS reviewsPending FROM tour_reviews WHERE status = 'pending'`)
    .get() as { reviewsPending: number }

  const tours = db
    .prepare(
      `SELECT COALESCE(SUM(is_published = 1), 0) AS published, COALESCE(SUM(is_published = 0), 0) AS hidden FROM tours`,
    )
    .get() as AdminStats['tours']

  // Daily counts for the chart; days without bookings are filled with zeros below.
  const start = new Date(now)
  start.setUTCHours(0, 0, 0, 0)
  start.setUTCDate(start.getUTCDate() - (CHART_DAYS - 1))
  const dayRows = db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS date, COUNT(*) AS count
       FROM bookings WHERE created_at >= ? GROUP BY date`,
    )
    .all(start.toISOString()) as { date: string; count: number }[]
  const perDay = new Map(dayRows.map((row) => [row.date, row.count]))
  const bookingsByDay = Array.from({ length: CHART_DAYS }, (_, index) => {
    const day = new Date(start)
    day.setUTCDate(start.getUTCDate() + index)
    const date = isoDay(day)
    return { date, count: perDay.get(date) ?? 0 }
  })

  const topTours = db
    .prepare(
      `SELECT t.slug, t.title, COUNT(b.id) AS count
       FROM bookings b JOIN tours t ON t.id = b.tour_id
       GROUP BY t.id
       ORDER BY count DESC, t.popularity ASC
       LIMIT 5`,
    )
    .all() as AdminStats['topTours']

  const recentBookings = db
    .prepare(`${BOOKING_SELECT} ORDER BY b.created_at DESC, b.id DESC LIMIT 5`)
    .all() as AdminBooking[]

  return {
    bookings: { total: Object.values(byStatus).reduce((sum, count) => sum + count, 0), byStatus },
    confirmedValue,
    reviewsPending,
    tours,
    bookingsByDay,
    topTours,
    recentBookings,
  }
}
