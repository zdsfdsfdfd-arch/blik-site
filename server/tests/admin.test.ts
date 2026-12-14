import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { Tour } from '../../src/types'
import type {
  AdminBookingDetails,
  AdminStats,
  AdminTour,
  BookingList,
  LoginResponse,
  ReviewList,
  TourListResponse,
} from '../../src/types/api'
import { startTestServer, type TestServer } from './helpers'

let api: TestServer
let token: string

before(async () => {
  api = await startTestServer({ demo: true })
  token = await api.login()
})
after(() => api.close())

describe('authentication', () => {
  it('protects admin routes', async () => {
    assert.equal((await api.request('/admin/stats')).status, 401)
    assert.equal((await api.request('/admin/stats', { token: 'forged-token' })).status, 401)
  })

  it('rejects a wrong password with the same message as an unknown email', async () => {
    const wrong = await api.request('/auth/login', { method: 'POST', json: { email: 'admin@plan.travel', password: 'nope' } })
    const unknown = await api.request('/auth/login', { method: 'POST', json: { email: 'ghost@plan.travel', password: 'nope' } })
    assert.equal(wrong.status, 401)
    assert.equal(unknown.status, 401)
    assert.deepEqual(await wrong.json(), await unknown.json())
  })

  it('logs in case-insensitively and logs out', async () => {
    const response = await api.request('/auth/login', {
      method: 'POST',
      json: { email: 'ADMIN@plan.travel', password: 'plan-admin-2026' },
    })
    const session = (await response.json()) as LoginResponse
    assert.equal(session.admin.email, 'admin@plan.travel')
    assert.equal((await api.request('/auth/me', { token: session.token })).status, 200)
    assert.equal((await api.request('/auth/logout', { method: 'POST', token: session.token })).status, 204)
    assert.equal((await api.request('/auth/me', { token: session.token })).status, 401)
  })

  it('stores only a hash of the session token', () => {
    const rows = api.db.prepare('SELECT token_hash FROM sessions').all() as { token_hash: string }[]
    assert.ok(rows.every((row) => row.token_hash !== token && /^[0-9a-f]{64}$/.test(row.token_hash)))
  })
})

describe('bookings management', () => {
  it('lists, filters and searches bookings', async () => {
    const all = (await (await api.request('/admin/bookings?pageSize=5', { token })).json()) as BookingList
    assert.equal(all.items.length, 5)
    assert.equal(all.total, all.counts.all)
    assert.ok(all.counts.new > 0)

    const confirmed = (await (await api.request('/admin/bookings?status=confirmed', { token })).json()) as BookingList
    assert.ok(confirmed.items.every((item) => item.status === 'confirmed'))

    const byName = (await (await api.request(`/admin/bookings?q=${encodeURIComponent('ирина')}`, { token })).json()) as BookingList
    assert.deepEqual(byName.items.map((item) => item.name), ['Ирина Смирнова'])

    const byPhone = (await (await api.request('/admin/bookings?q=916204', { token })).json()) as BookingList
    assert.deepEqual(byPhone.items.map((item) => item.name), ['Ирина Смирнова'])
  })

  it('changes status, keeps a history and the note', async () => {
    const list = (await (await api.request('/admin/bookings?status=new&pageSize=1', { token })).json()) as BookingList
    const id = list.items[0].id
    const response = await api.request(`/admin/bookings/${id}`, {
      method: 'PATCH',
      token,
      json: { status: 'confirmed', note: 'Предоплата получена', adminNote: 'VIP-клиент' },
    })
    const booking = (await response.json()) as AdminBookingDetails
    assert.equal(booking.status, 'confirmed')
    assert.equal(booking.adminNote, 'VIP-клиент')
    const last = booking.events.at(-1)!
    assert.equal(last.status, 'confirmed')
    assert.equal(last.note, 'Предоплата получена')
    assert.equal(last.adminName, 'Администратор PLAN')
  })

  it('validates updates and deletes bookings', async () => {
    assert.equal((await api.request('/admin/bookings/1', { method: 'PATCH', token, json: { status: 'lost' } })).status, 400)
    assert.equal((await api.request('/admin/bookings/99999', { token })).status, 404)
    assert.equal((await api.request('/admin/bookings/1', { method: 'DELETE', token })).status, 204)
    assert.equal((await api.request('/admin/bookings/1', { token })).status, 404)
    const events = api.db.prepare('SELECT COUNT(*) AS count FROM booking_events WHERE booking_id = 1').get()
    assert.deepEqual(events, { count: 0 })
  })
})

describe('tours management', () => {
  it('hides a tour from the public catalogue and edits its price', async () => {
    const patch = await api.request('/admin/tours/paris-weekend', {
      method: 'PATCH',
      token,
      json: { isPublished: false, price: 990 },
    })
    const { tour } = (await patch.json()) as { tour: AdminTour }
    assert.equal(tour.isPublished, false)
    assert.equal(tour.price, 990)

    const { tours } = (await (await api.request('/tours')).json()) as TourListResponse
    assert.ok(!tours.some((item) => item.slug === 'paris-weekend'))
    assert.equal((await api.request('/tours/paris-weekend')).status, 404)

    const bookingForHidden = await api.request('/bookings', {
      method: 'POST',
      json: { name: 'Анна', phone: '+7 900 123-45-67', email: 'a@example.com', destination: 'paris-weekend', date: '2030-01-01', travellers: 1, comment: '' },
    })
    assert.equal(bookingForHidden.status, 400)
  })

  it('rejects invalid tour fields', async () => {
    const response = await api.request('/admin/tours/bali-experience', { method: 'PATCH', token, json: { price: -5 } })
    assert.equal(response.status, 400)
  })
})

describe('review moderation', () => {
  it('recalculates the rating when a site review is approved', async () => {
    const before = ((await (await api.request('/tours/swiss-alps')).json()) as { tour: Tour }).tour
    const pending = (await (await api.request('/admin/reviews?status=pending', { token })).json()) as ReviewList
    const review = pending.items.find((item) => item.tourSlug === 'swiss-alps')!

    const response = await api.request(`/admin/reviews/${review.id}`, { method: 'PATCH', token, json: { status: 'approved' } })
    assert.equal(response.status, 200)

    const afterApproval = ((await (await api.request('/tours/swiss-alps')).json()) as { tour: Tour }).tour
    assert.equal(afterApproval.reviewsCount, before.reviewsCount + 1)
    assert.ok(afterApproval.reviews.some((item) => item.name === review.name))
    const expected = Math.round(((before.rating * before.reviewsCount + review.rating) / (before.reviewsCount + 1)) * 10) / 10
    assert.equal(afterApproval.rating, expected)
  })

  it('reports dashboard statistics', async () => {
    const stats = (await (await api.request('/admin/stats', { token })).json()) as AdminStats
    assert.equal(stats.bookingsByDay.length, 14)
    assert.equal(stats.tours.hidden, 1)
    assert.ok(stats.bookings.total > 0)
    assert.ok(stats.confirmedValue > 0)
    assert.equal(stats.recentBookings.length, 5)
  })
})

describe('rate limiting', () => {
  it('blocks repeated failed logins', async () => {
    const isolated = await startTestServer()
    try {
      let last = 0
      for (let attempt = 0; attempt < 11; attempt += 1) {
        last = (await isolated.request('/auth/login', { method: 'POST', json: { email: 'x@y.z', password: 'wrong' } })).status
      }
      assert.equal(last, 429)
    } finally {
      await isolated.close()
    }
  })
})
