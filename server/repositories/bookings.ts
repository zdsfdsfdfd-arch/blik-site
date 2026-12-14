import type {
  AdminBooking,
  AdminBookingDetails,
  BookingCreated,
  BookingEvent,
  BookingList,
  BookingStatus,
  BookingUpdate,
} from '../../src/types/api'
import { BOOKING_STATUSES } from '../../src/lib/statuses'
import type { DB } from '../db/connection'

export interface NewBooking {
  tourId: string | null
  destination: string
  name: string
  phone: string
  email: string
  travelDate: string
  travellers: number
  comment: string
}

export interface BookingQuery {
  status?: BookingStatus
  search?: string
  page: number
  pageSize: number
}

export const BOOKING_SELECT = `
  SELECT b.id, b.reference, t.slug AS tourSlug, t.title AS tourTitle,
         b.destination_label AS destination, b.customer_name AS name, b.phone, b.email,
         b.travel_date AS travelDate, b.travellers, b.comment, b.status,
         b.admin_note AS adminNote, b.created_at AS createdAt, b.updated_at AS updatedAt,
         CASE WHEN t.price IS NULL THEN NULL ELSE t.price * b.travellers END AS estimatedValue
  FROM bookings b
  LEFT JOIN tours t ON t.id = b.tour_id`

export function createBooking(db: DB, booking: NewBooking): BookingCreated {
  return db.transaction(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO bookings (tour_id, destination_label, customer_name, phone, email, travel_date, travellers, comment)
         VALUES (@tourId, @destination, @name, @phone, @email, @travelDate, @travellers, @comment)`,
      )
      .run(booking)
    const id = Number(lastInsertRowid)
    db.prepare(`INSERT INTO booking_events (booking_id, status, note) VALUES (?, 'new', 'Заявка отправлена с сайта')`).run(id)
    // The reference number is assigned by the trg_bookings_reference trigger.
    return db
      .prepare('SELECT id, reference, destination_label AS destination, created_at AS createdAt FROM bookings WHERE id = ?')
      .get(id) as BookingCreated
  })()
}

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
}

function searchClause(search: string | undefined) {
  const query = search?.trim()
  if (!query) return { clause: '', params: {} }
  const digits = query.replace(/\D/g, '')
  const conditions = [
    `ulower(b.customer_name) LIKE @search ESCAPE '\\'`,
    `ulower(b.email) LIKE @search ESCAPE '\\'`,
    `ulower(b.reference) LIKE @search ESCAPE '\\'`,
    `ulower(b.destination_label) LIKE @search ESCAPE '\\'`,
  ]
  const params: Record<string, string> = { search: likePattern(query.toLocaleLowerCase('ru-RU')) }
  if (digits.length >= 3) {
    conditions.push('digits(b.phone) LIKE @digits')
    params.digits = `%${digits}%`
  }
  return { clause: `(${conditions.join(' OR ')})`, params }
}

export function listBookings(db: DB, query: BookingQuery): BookingList {
  const search = searchClause(query.search)
  const searchWhere = search.clause ? `WHERE ${search.clause}` : ''

  const counts = Object.fromEntries([...BOOKING_STATUSES, 'all'].map((status) => [status, 0])) as BookingList['counts']
  const countRows = db
    .prepare(`SELECT b.status, COUNT(*) AS count FROM bookings b ${searchWhere} GROUP BY b.status`)
    .all(search.params) as { status: BookingStatus; count: number }[]
  for (const row of countRows) {
    counts[row.status] = row.count
    counts.all += row.count
  }

  const where = [search.clause, query.status ? 'b.status = @status' : ''].filter(Boolean)
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const params = { ...search.params, ...(query.status ? { status: query.status } : {}) }

  const items = db
    .prepare(`${BOOKING_SELECT} ${whereSql} ORDER BY b.created_at DESC, b.id DESC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: query.pageSize, offset: (query.page - 1) * query.pageSize }) as AdminBooking[]

  return {
    items,
    total: query.status ? counts[query.status] : counts.all,
    page: query.page,
    pageSize: query.pageSize,
    counts,
  }
}

export function getBooking(db: DB, id: number): AdminBookingDetails | undefined {
  const booking = db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`).get(id) as AdminBooking | undefined
  if (!booking) return undefined
  const events = db
    .prepare(
      `SELECT e.id, e.status, e.note, a.name AS adminName, e.created_at AS createdAt
       FROM booking_events e
       LEFT JOIN admins a ON a.id = e.admin_id
       WHERE e.booking_id = ?
       ORDER BY e.created_at ASC, e.id ASC`,
    )
    .all(id) as BookingEvent[]
  return { ...booking, events }
}

/** Changes status and/or note; a status change is written to the history in the same transaction. */
export function updateBooking(
  db: DB,
  id: number,
  update: BookingUpdate,
  adminId: number,
): AdminBookingDetails | undefined {
  return db.transaction(() => {
    const current = db.prepare('SELECT status, admin_note AS adminNote FROM bookings WHERE id = ?').get(id) as
      | { status: BookingStatus; adminNote: string }
      | undefined
    if (!current) return undefined

    if (update.status && update.status !== current.status) {
      db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(update.status, id)
      db.prepare('INSERT INTO booking_events (booking_id, status, note, admin_id) VALUES (?, ?, ?, ?)').run(
        id,
        update.status,
        update.note?.trim() ?? '',
        adminId,
      )
    }
    if (update.adminNote !== undefined && update.adminNote !== current.adminNote) {
      db.prepare('UPDATE bookings SET admin_note = ? WHERE id = ?').run(update.adminNote, id)
    }
    return getBooking(db, id)
  })()
}

export function deleteBooking(db: DB, id: number): boolean {
  return db.prepare('DELETE FROM bookings WHERE id = ?').run(id).changes > 0
}
