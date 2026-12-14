import type { RegionId, Tour, TourSummary, TravelType } from '../../src/types'
import type { AdminTour, TourUpdate } from '../../src/types/api'
import type { SortId, TourFilters } from '../../src/lib/filters'
import type { DB } from '../db/connection'

interface SummaryRow {
  id: string
  slug: string
  title: string
  keyword: string
  country: string
  city: string
  region: RegionId
  days: number
  price: number
  rating: number
  reviewsCount: number
  popularity: number
  summary: string
  photo: string
  alt: string
  types: string | null
  season: string | null
}

interface DetailRow extends SummaryRow {
  groupSize: string
  description: string
  hotelName: string
  hotelStars: number
  hotelArea: string
  meals: string
}

interface AdminRow extends SummaryRow {
  isPublished: number
  bookingsCount: number
  updatedAt: string
}

const SUMMARY_COLUMNS = `
  t.id, t.slug, t.title, t.keyword, t.country, t.city, t.region_id AS region,
  t.days, t.price, r.rating, r.reviews_count AS reviewsCount, t.popularity,
  t.summary, t.photo, t.alt,
  (SELECT group_concat(tt.type, ',' ORDER BY tt.position) FROM tour_types tt WHERE tt.tour_id = t.id) AS types,
  (SELECT group_concat(ts.month, ',' ORDER BY ts.month) FROM tour_seasons ts WHERE ts.tour_id = t.id) AS season`

const FROM_TOURS = 'FROM tours t JOIN tour_ratings r ON r.tour_id = t.id'

const SORT_SQL: Record<SortId, string> = {
  popular: 't.popularity ASC',
  rating: 'r.rating DESC, r.reviews_count DESC, t.popularity ASC',
  'price-asc': 't.price ASC, t.popularity ASC',
  'price-desc': 't.price DESC, t.popularity ASC',
  duration: 't.days ASC, t.popularity ASC',
}

function toSummary(row: SummaryRow): TourSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    keyword: row.keyword,
    country: row.country,
    city: row.city,
    region: row.region,
    days: row.days,
    price: row.price,
    rating: row.rating,
    reviewsCount: row.reviewsCount,
    popularity: row.popularity,
    types: (row.types ? row.types.split(',') : []) as TravelType[],
    season: row.season ? row.season.split(',').map(Number) : [],
    summary: row.summary,
    photo: row.photo,
    alt: row.alt,
  }
}

/** Builds the WHERE clause for the catalogue filters; mirrors filterTours() in src/lib/filters.ts. */
function filterClauses(filters: Partial<TourFilters>) {
  const clauses: string[] = []
  const params: Record<string, string | number> = {}

  if (filters.destination) {
    clauses.push(`(t.region_id = @destination
      OR ulower(t.country) = ulower(@destination)
      OR ulower(t.city) = ulower(@destination)
      OR instr(ulower(t.title), ulower(@destination)) > 0)`)
    params.destination = filters.destination
  }

  const month = filters.date ? Number(filters.date.slice(5, 7)) : 0
  if (month >= 1 && month <= 12) {
    clauses.push('EXISTS (SELECT 1 FROM tour_seasons s WHERE s.tour_id = t.id AND s.month = @month)')
    params.month = month
  }

  if (filters.duration === 'short') clauses.push('t.days <= 5')
  else if (filters.duration === 'medium') clauses.push('t.days BETWEEN 6 AND 8')
  else if (filters.duration === 'long') clauses.push('t.days >= 9')

  if (filters.budget === '2000+') clauses.push('t.price >= 2000')
  else if (filters.budget && filters.budget !== 'any') {
    clauses.push('t.price <= @maxPrice')
    params.maxPrice = Number(filters.budget)
  }

  if (filters.type && filters.type !== 'all') {
    clauses.push('EXISTS (SELECT 1 FROM tour_types tt WHERE tt.tour_id = t.id AND tt.type = @type)')
    params.type = filters.type
  }

  return { clauses, params }
}

export function listPublishedTours(
  db: DB,
  filters: Partial<TourFilters> = {},
  sort: SortId = 'popular',
): TourSummary[] {
  const { clauses, params } = filterClauses(filters)
  const where = ['t.is_published = 1', ...clauses].join(' AND ')
  const rows = db
    .prepare(`SELECT ${SUMMARY_COLUMNS} ${FROM_TOURS} WHERE ${where} ORDER BY ${SORT_SQL[sort]}`)
    .all(params) as SummaryRow[]
  return rows.map(toSummary)
}

export function countPublishedTours(db: DB): number {
  return (db.prepare('SELECT COUNT(*) AS count FROM tours WHERE is_published = 1').get() as { count: number }).count
}

export function findTourRef(
  db: DB,
  slug: string,
  options: { publishedOnly?: boolean } = {},
): { id: string; title: string; country: string } | undefined {
  const published = options.publishedOnly === false ? '' : 'AND is_published = 1'
  return db.prepare(`SELECT id, title, country FROM tours WHERE slug = ? ${published}`).get(slug) as
    | { id: string; title: string; country: string }
    | undefined
}

/** Full tour with every related table, as the public tour page needs it. */
export function getTourDetails(db: DB, slug: string): Tour | undefined {
  const row = db
    .prepare(
      `SELECT ${SUMMARY_COLUMNS},
              t.group_size AS groupSize, t.description, t.hotel_name AS hotelName,
              t.hotel_stars AS hotelStars, t.hotel_area AS hotelArea, t.meals
       ${FROM_TOURS}
       WHERE t.slug = ? AND t.is_published = 1`,
    )
    .get(slug) as DetailRow | undefined
  if (!row) return undefined

  const highlights = db
    .prepare('SELECT text FROM tour_highlights WHERE tour_id = ? ORDER BY position')
    .all(row.id) as { text: string }[]
  const gallery = db
    .prepare('SELECT photo, alt FROM tour_photos WHERE tour_id = ? ORDER BY position')
    .all(row.id) as { photo: string; alt: string }[]
  const inclusions = db
    .prepare('SELECT is_included AS included, text FROM tour_inclusions WHERE tour_id = ? ORDER BY position')
    .all(row.id) as { included: number; text: string }[]
  const itinerary = db
    .prepare('SELECT day, title, description FROM itinerary_days WHERE tour_id = ? ORDER BY day')
    .all(row.id) as Tour['itinerary']
  const reviews = db
    .prepare(
      `SELECT author_name AS name, author_city AS city, rating, text, substr(created_at, 1, 10) AS date
       FROM tour_reviews
       WHERE tour_id = ? AND status = 'approved'
       ORDER BY created_at DESC, id DESC
       LIMIT 12`,
    )
    .all(row.id) as Tour['reviews']

  return {
    ...toSummary(row),
    groupSize: row.groupSize,
    description: row.description.split(/\n{2,}/),
    highlights: highlights.map((item) => item.text),
    gallery,
    hotel: { name: row.hotelName, stars: row.hotelStars, area: row.hotelArea },
    meals: row.meals,
    included: inclusions.filter((item) => item.included === 1).map((item) => item.text),
    excluded: inclusions.filter((item) => item.included === 0).map((item) => item.text),
    itinerary,
    reviews,
  }
}

// ---------- Admin ----------

const ADMIN_SELECT = `SELECT ${SUMMARY_COLUMNS},
    t.is_published AS isPublished, t.updated_at AS updatedAt,
    (SELECT COUNT(*) FROM bookings b WHERE b.tour_id = t.id) AS bookingsCount
  ${FROM_TOURS}`

function toAdminTour(row: AdminRow): AdminTour {
  return { ...toSummary(row), isPublished: row.isPublished === 1, bookingsCount: row.bookingsCount, updatedAt: row.updatedAt }
}

export function listAdminTours(db: DB): AdminTour[] {
  const rows = db.prepare(`${ADMIN_SELECT} ORDER BY t.popularity ASC`).all() as AdminRow[]
  return rows.map(toAdminTour)
}

export function getAdminTour(db: DB, slug: string): AdminTour | undefined {
  const row = db.prepare(`${ADMIN_SELECT} WHERE t.slug = ?`).get(slug) as AdminRow | undefined
  return row ? toAdminTour(row) : undefined
}

const UPDATE_COLUMNS: Record<keyof TourUpdate, string> = {
  title: 'title',
  summary: 'summary',
  price: 'price',
  days: 'days',
  popularity: 'popularity',
  isPublished: 'is_published',
}

/** Updates only the fields present in the patch. Returns undefined when the tour does not exist. */
export function updateTour(db: DB, slug: string, patch: TourUpdate): AdminTour | undefined {
  const keys = (Object.keys(patch) as (keyof TourUpdate)[]).filter((key) => patch[key] !== undefined)
  if (keys.length > 0) {
    const assignments = keys.map((key) => `${UPDATE_COLUMNS[key]} = @${key}`).join(', ')
    const params: Record<string, string | number> = { slug }
    for (const key of keys) {
      const value = patch[key]
      params[key] = typeof value === 'boolean' ? Number(value) : (value as string | number)
    }
    db.prepare(`UPDATE tours SET ${assignments} WHERE slug = @slug`).run(params)
  }
  return getAdminTour(db, slug)
}
