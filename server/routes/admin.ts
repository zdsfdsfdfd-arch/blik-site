import { Router } from 'express'
import type { BookingUpdate, TourUpdate } from '../../src/types/api'
import { isBookingStatus, isReviewStatus } from '../../src/lib/statuses'
import type { DB } from '../db/connection'
import { HttpError, notFound } from '../lib/http'
import { idParam, optionalBoolean, optionalInteger, optionalString, requireObject } from '../lib/parse'
import { currentAdmin } from '../middleware/auth'
import { deleteBooking, getBooking, listBookings, updateBooking } from '../repositories/bookings'
import { deleteReview, listReviews, moderateReview } from '../repositories/reviews'
import { getDashboardStats } from '../repositories/stats'
import { listAdminTours, updateTour } from '../repositories/tours'

/** Routes for staff; mounted behind requireAdmin(). */
export function adminRouter(db: DB): Router {
  const router = Router()

  router.get('/stats', (_req, res) => {
    res.json(getDashboardStats(db))
  })

  // ---------- Bookings ----------

  router.get('/bookings', (req, res) => {
    const status = req.query.status
    if (status !== undefined && status !== '' && !isBookingStatus(status)) throw new HttpError(400, 'Неизвестный статус.')
    const page = optionalInteger(req.query.page, 'page', { min: 1, max: 10_000 }) ?? 1
    const pageSize = optionalInteger(req.query.pageSize, 'pageSize', { min: 1, max: 100 }) ?? 20
    const search = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : undefined
    res.json(listBookings(db, { status: isBookingStatus(status) ? status : undefined, search, page, pageSize }))
  })

  router.get('/bookings/:id', (req, res) => {
    const booking = getBooking(db, idParam(req.params.id))
    if (!booking) throw notFound('Заявка не найдена.')
    res.json(booking)
  })

  router.patch('/bookings/:id', (req, res) => {
    const body = requireObject(req.body)
    if (body.status !== undefined && !isBookingStatus(body.status)) throw new HttpError(400, 'Неизвестный статус.')
    const update: BookingUpdate = {
      status: body.status as BookingUpdate['status'],
      adminNote: optionalString(body.adminNote, 'Заметка', { max: 2000 }),
      note: optionalString(body.note, 'Комментарий к статусу', { max: 500 }),
    }
    const booking = updateBooking(db, idParam(req.params.id), update, currentAdmin(res).id)
    if (!booking) throw notFound('Заявка не найдена.')
    res.json(booking)
  })

  router.delete('/bookings/:id', (req, res) => {
    if (!deleteBooking(db, idParam(req.params.id))) throw notFound('Заявка не найдена.')
    res.status(204).end()
  })

  // ---------- Tours ----------

  router.get('/tours', (_req, res) => {
    res.json({ tours: listAdminTours(db) })
  })

  router.patch('/tours/:slug', (req, res) => {
    const body = requireObject(req.body)
    const update: TourUpdate = {
      title: optionalString(body.title, 'Название', { min: 2, max: 80 }),
      summary: optionalString(body.summary, 'Краткое описание', { min: 10, max: 300 }),
      price: optionalInteger(body.price, 'Цена', { min: 100, max: 100_000 }),
      days: optionalInteger(body.days, 'Длительность', { min: 1, max: 60 }),
      popularity: optionalInteger(body.popularity, 'Позиция', { min: 1, max: 999 }),
      isPublished: optionalBoolean(body.isPublished, 'Опубликован'),
    }
    const tour = updateTour(db, req.params.slug, update)
    if (!tour) throw notFound('Тур не найден.')
    res.json({ tour })
  })

  // ---------- Reviews ----------

  router.get('/reviews', (req, res) => {
    const status = req.query.status
    if (status !== undefined && status !== '' && !isReviewStatus(status)) throw new HttpError(400, 'Неизвестный статус.')
    res.json(listReviews(db, isReviewStatus(status) ? status : undefined))
  })

  router.patch('/reviews/:id', (req, res) => {
    const body = requireObject(req.body)
    if (!isReviewStatus(body.status)) throw new HttpError(400, 'Укажите статус: pending, approved или rejected.')
    const review = moderateReview(db, idParam(req.params.id), body.status, currentAdmin(res).id)
    if (!review) throw notFound('Отзыв не найден.')
    res.json({ review })
  })

  router.delete('/reviews/:id', (req, res) => {
    if (!deleteReview(db, idParam(req.params.id))) throw notFound('Отзыв не найден.')
    res.status(204).end()
  })

  return router
}
