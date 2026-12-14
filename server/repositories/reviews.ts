import type { AdminReview, ReviewCreated, ReviewList, ReviewStatus } from '../../src/types/api'
import { REVIEW_STATUSES } from '../../src/lib/statuses'
import type { DB } from '../db/connection'
import { nowISO } from '../db/connection'

export interface NewReview {
  name: string
  city: string
  rating: number
  text: string
}

const REVIEW_SELECT = `
  SELECT r.id, t.slug AS tourSlug, t.title AS tourTitle, r.author_name AS name, r.author_city AS city,
         r.rating, r.text, r.status, r.source, r.created_at AS createdAt, r.moderated_at AS moderatedAt
  FROM tour_reviews r
  JOIN tours t ON t.id = r.tour_id`

/** Reviews from the site always start in moderation. */
export function createReview(db: DB, tourId: string, review: NewReview): ReviewCreated {
  return db
    .prepare(
      `INSERT INTO tour_reviews (tour_id, author_name, author_city, rating, text, source, status)
       VALUES (@tourId, @name, @city, @rating, @text, 'site', 'pending')
       RETURNING id, status`,
    )
    .get({ tourId, ...review }) as ReviewCreated
}

export function listReviews(db: DB, status?: ReviewStatus): ReviewList {
  const counts = Object.fromEntries([...REVIEW_STATUSES, 'all'].map((key) => [key, 0])) as ReviewList['counts']
  const rows = db.prepare('SELECT status, COUNT(*) AS count FROM tour_reviews GROUP BY status').all() as {
    status: ReviewStatus
    count: number
  }[]
  for (const row of rows) {
    counts[row.status] = row.count
    counts.all += row.count
  }

  const items = db
    .prepare(`${REVIEW_SELECT} ${status ? 'WHERE r.status = ?' : ''} ORDER BY r.created_at DESC, r.id DESC LIMIT 200`)
    .all(...(status ? [status] : [])) as AdminReview[]
  return { items, counts }
}

export function moderateReview(db: DB, id: number, status: ReviewStatus, adminId: number): AdminReview | undefined {
  const { changes } = db
    .prepare('UPDATE tour_reviews SET status = ?, moderated_at = ?, moderated_by = ? WHERE id = ?')
    .run(status, nowISO(), adminId, id)
  if (changes === 0) return undefined
  return db.prepare(`${REVIEW_SELECT} WHERE r.id = ?`).get(id) as AdminReview
}

export function deleteReview(db: DB, id: number): boolean {
  return db.prepare('DELETE FROM tour_reviews WHERE id = ?').run(id).changes > 0
}
