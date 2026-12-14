import { regions } from '../../src/data/destinations'
import { tours } from '../../src/data/tours'
import type { DB } from './connection'

export function isCatalogEmpty(db: DB): boolean {
  return (db.prepare('SELECT COUNT(*) AS count FROM tours').get() as { count: number }).count === 0
}

/** Loads regions, tours and their historical reviews from the bundled site data. */
export function seedCatalog(db: DB): { regions: number; tours: number } {
  const insertRegion = db.prepare(
    'INSERT INTO regions (id, name, tagline, photo, alt, sort_order) VALUES (@id, @name, @tagline, @photo, @alt, @sortOrder)',
  )
  const insertCity = db.prepare('INSERT INTO region_cities (region_id, position, name) VALUES (?, ?, ?)')
  const insertTour = db.prepare(
    `INSERT INTO tours (
       id, slug, title, keyword, country, city, region_id, days, price, base_rating, base_reviews_count,
       popularity, group_size, summary, description, photo, alt, hotel_name, hotel_stars, hotel_area, meals
     ) VALUES (
       @id, @slug, @title, @keyword, @country, @city, @region, @days, @price, @rating, @reviewsCount,
       @popularity, @groupSize, @summary, @description, @photo, @alt, @hotelName, @hotelStars, @hotelArea, @meals
     )`,
  )
  const insertType = db.prepare('INSERT INTO tour_types (tour_id, type, position) VALUES (?, ?, ?)')
  const insertSeason = db.prepare('INSERT INTO tour_seasons (tour_id, month) VALUES (?, ?)')
  const insertHighlight = db.prepare('INSERT INTO tour_highlights (tour_id, position, text) VALUES (?, ?, ?)')
  const insertInclusion = db.prepare(
    'INSERT INTO tour_inclusions (tour_id, is_included, position, text) VALUES (?, ?, ?, ?)',
  )
  const insertPhoto = db.prepare('INSERT INTO tour_photos (tour_id, position, photo, alt) VALUES (?, ?, ?, ?)')
  const insertDay = db.prepare('INSERT INTO itinerary_days (tour_id, day, title, description) VALUES (?, ?, ?, ?)')
  const insertReview = db.prepare(
    `INSERT INTO tour_reviews (tour_id, author_name, author_city, rating, text, source, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'seed', 'approved', ?)`,
  )

  db.transaction(() => {
    regions.forEach((region, index) => {
      insertRegion.run({ ...region, sortOrder: index })
      region.cities.forEach((city, position) => insertCity.run(region.id, position, city))
    })

    for (const tour of tours) {
      insertTour.run({
        ...tour,
        description: tour.description.join('\n\n'),
        hotelName: tour.hotel.name,
        hotelStars: tour.hotel.stars,
        hotelArea: tour.hotel.area,
      })
      tour.types.forEach((type, position) => insertType.run(tour.id, type, position))
      tour.season.forEach((month) => insertSeason.run(tour.id, month))
      tour.highlights.forEach((text, position) => insertHighlight.run(tour.id, position, text))
      tour.included.forEach((text, position) => insertInclusion.run(tour.id, 1, position, text))
      tour.excluded.forEach((text, position) => insertInclusion.run(tour.id, 0, position, text))
      tour.gallery.forEach((item, position) => insertPhoto.run(tour.id, position, item.photo, item.alt))
      tour.itinerary.forEach((day) => insertDay.run(tour.id, day.day, day.title, day.description))
      tour.reviews.forEach((review) =>
        insertReview.run(tour.id, review.name, review.city, review.rating, review.text, `${review.date}T12:00:00.000Z`),
      )
    }
  })()

  return { regions: regions.length, tours: tours.length }
}
