import { Router } from 'express'
import type {
  BookingCreated,
  DestinationSummary,
  HealthResponse,
  ReviewCreated,
  TourListResponse,
} from '../../src/types/api'
import type { Tour } from '../../src/types'
import { parseFilters, parseSort } from '../../src/lib/filters'
import { CUSTOM_ROUTE, CUSTOM_ROUTE_LABEL } from '../../src/lib/tours'
import { hasErrors, validateBooking, validateReview } from '../../src/lib/validation'
import type { DB } from '../db/connection'
import { HttpError, notFound, validationError } from '../lib/http'
import { asText, requireObject } from '../lib/parse'
import { rateLimit } from '../middleware/rateLimit'
import { createBooking } from '../repositories/bookings'
import { listDestinations } from '../repositories/regions'
import { createReview } from '../repositories/reviews'
import { countPublishedTours, findTourRef, getTourDetails, listPublishedTours } from '../repositories/tours'

/** Earliest travel date the server accepts: yesterday in UTC, so visitors in any time zone can pick their today. */
function earliestTravelDate(): string {
  return new Date(Date.now() - 24 * 3_600_000).toISOString().slice(0, 10)
}

export function publicRouter(db: DB): Router {
  const router = Router()

  router.get('/health', (_req, res) => {
    const body: HealthResponse = { status: 'ok', tours: countPublishedTours(db), time: new Date().toISOString() }
    res.json(body)
  })

  router.get('/destinations', (_req, res) => {
    const body: { destinations: DestinationSummary[] } = { destinations: listDestinations(db) }
    res.json(body)
  })

  // Accepts the same query parameters as the catalogue page URL: destination, date, duration, budget, type, sort.
  router.get('/tours', (req, res) => {
    const params = new URL(req.originalUrl, 'http://localhost').searchParams
    const tours = listPublishedTours(db, parseFilters(params), parseSort(params))
    const body: TourListResponse = { tours, total: tours.length }
    res.set('Cache-Control', 'no-cache').json(body)
  })

  router.get('/tours/:slug', (req, res) => {
    const tour = getTourDetails(db, req.params.slug)
    if (!tour) throw notFound('Тур не найден или снят с публикации.')
    const body: { tour: Tour } = { tour }
    res.set('Cache-Control', 'no-cache').json(body)
  })

  router.post('/bookings', rateLimit({ windowMs: 10 * 60_000, max: 10 }), (req, res) => {
    const body = requireObject(req.body)
    const values = {
      name: asText(body.name),
      phone: asText(body.phone),
      email: asText(body.email),
      destination: asText(body.destination),
      date: asText(body.date),
      travellers: asText(body.travellers),
      comment: asText(body.comment),
    }

    const errors = validateBooking(values, { today: earliestTravelDate() })
    let tour: ReturnType<typeof findTourRef>
    if (!errors.destination && values.destination !== CUSTOM_ROUTE) {
      tour = findTourRef(db, values.destination)
      if (!tour) errors.destination = 'Выберите направление из списка.'
    }
    if (hasErrors(errors)) throw validationError(errors)

    const created: BookingCreated = createBooking(db, {
      tourId: tour?.id ?? null,
      destination: tour ? `${tour.title} · ${tour.country}` : CUSTOM_ROUTE_LABEL,
      name: values.name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      travelDate: values.date,
      travellers: Number(values.travellers),
      comment: values.comment.trim(),
    })
    res.status(201).json(created)
  })

  router.post('/tours/:slug/reviews', rateLimit({ windowMs: 10 * 60_000, max: 5 }), (req, res) => {
    const tour = findTourRef(db, req.params.slug)
    if (!tour) throw notFound('Тур не найден или снят с публикации.')

    const body = requireObject(req.body)
    const values = {
      name: asText(body.name),
      city: asText(body.city),
      rating: asText(body.rating),
      text: asText(body.text),
    }
    const errors = validateReview(values)
    if (hasErrors(errors)) throw validationError(errors)

    const created: ReviewCreated = createReview(db, tour.id, {
      name: values.name.trim(),
      city: values.city.trim(),
      rating: Number(values.rating),
      text: values.text.trim(),
    })
    res.status(201).json(created)
  })

  router.all('/bookings', () => {
    throw new HttpError(405, 'Метод не поддерживается.')
  })

  return router
}
