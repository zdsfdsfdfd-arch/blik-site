import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { tours as bundledTours } from '../../src/data/tours'
import { filterTours, sortTours, type TourFilters } from '../../src/lib/filters'
import type { Tour, TourSummary } from '../../src/types'
import type { ApiErrorBody, BookingCreated, DestinationSummary, TourListResponse } from '../../src/types/api'
import { futureDate, startTestServer, type TestServer } from './helpers'

let api: TestServer
before(async () => {
  api = await startTestServer()
})
after(() => api.close())

describe('catalogue', () => {
  it('reports health', async () => {
    const response = await api.request('/health')
    assert.equal(response.status, 200)
    assert.equal(((await response.json()) as { tours: number }).tours, bundledTours.length)
  })

  it('lists destinations with tour counts', async () => {
    const { destinations } = (await (await api.request('/destinations')).json()) as { destinations: DestinationSummary[] }
    assert.equal(destinations.length, 6)
    const total = destinations.reduce((sum, region) => sum + region.tourCount, 0)
    assert.equal(total, bundledTours.length)
    assert.deepEqual(destinations[0].cities, ['Paris', 'Rome', 'Barcelona', 'Santorini'])
  })

  const cases: [string, Partial<TourFilters>][] = [
    ['', {}],
    ['type=beach', { type: 'beach' }],
    ['budget=1500&type=romance', { budget: '1500', type: 'romance' }],
    ['duration=long', { duration: 'long' }],
    ['budget=2000%2B', { budget: '2000+' }],
    ['destination=asia', { destination: 'asia' }],
    ['destination=%D0%AF%D0%BF%D0%BE%D0%BD%D0%B8%D1%8F', { destination: 'Япония' }],
    ['date=2027-07-15&duration=medium', { date: '2027-07-15', duration: 'medium' }],
  ]

  for (const [query, filters] of cases) {
    it(`filters in SQL exactly like the site does: ?${query || '(no filters)'}`, async () => {
      const { tours } = (await (await api.request(`/tours?${query}`)).json()) as TourListResponse
      const expected = filterTours(bundledTours, {
        destination: '',
        date: '',
        duration: 'any',
        people: 2,
        budget: 'any',
        type: 'all',
        ...filters,
      })
      assert.deepEqual(tours.map((tour) => tour.slug).sort(), expected.map((tour) => tour.slug).sort())
    })
  }

  it('sorts by price and by popularity', async () => {
    const byPrice = ((await (await api.request('/tours?sort=price-asc')).json()) as TourListResponse).tours
    assert.deepEqual(
      byPrice.map((tour) => tour.price),
      sortTours(bundledTours, 'price-asc').map((tour) => tour.price),
    )
    const popular = ((await (await api.request('/tours')).json()) as TourListResponse).tours
    assert.deepEqual(
      popular.map((tour) => tour.slug),
      sortTours(bundledTours, 'popular').map((tour) => tour.slug),
    )
  })

  it('returns a full tour identical to the bundled data', async () => {
    const original = bundledTours.find((tour) => tour.slug === 'bali-experience')!
    const { tour } = (await (await api.request('/tours/bali-experience')).json()) as { tour: Tour }
    const comparable = (item: Tour) => ({ ...item, reviews: [...item.reviews].sort((a, b) => a.name.localeCompare(b.name)) })
    assert.deepEqual(comparable(tour), comparable(original))
  })

  it('answers 404 for an unknown tour and unknown API paths', async () => {
    assert.equal((await api.request('/tours/atlantis')).status, 404)
    const response = await api.request('/no-such-endpoint')
    assert.equal(response.status, 404)
    assert.ok(((await response.json()) as ApiErrorBody).error.message)
  })
})

describe('bookings', () => {
  const valid = {
    name: 'Анна Иванова',
    phone: '+7 900 123-45-67',
    email: 'anna@example.com',
    destination: 'santorini-escape',
    date: futureDate(),
    travellers: 2,
    comment: 'Хотим номер с видом на море',
  }

  it('creates a booking with a reference number and history entry', async () => {
    const response = await api.request('/bookings', { method: 'POST', json: valid })
    assert.equal(response.status, 201)
    const created = (await response.json()) as BookingCreated
    assert.match(created.reference, /^PLAN-\d{4}-\d{5}$/)
    assert.equal(created.destination, 'Santorini Escape · Греция')

    const row = api.db.prepare('SELECT tour_id, status, travellers FROM bookings WHERE id = ?').get(created.id)
    assert.deepEqual(row, { tour_id: 't-santorini', status: 'new', travellers: 2 })
    const events = api.db.prepare('SELECT status FROM booking_events WHERE booking_id = ?').all(created.id)
    assert.deepEqual(events, [{ status: 'new' }])
  })

  it('accepts a tailor-made route without a tour', async () => {
    const response = await api.request('/bookings', { method: 'POST', json: { ...valid, destination: 'custom' } })
    assert.equal(response.status, 201)
    assert.equal(((await response.json()) as BookingCreated).destination, 'Индивидуальный маршрут')
  })

  it('returns field errors from the shared validator', async () => {
    const response = await api.request('/bookings', {
      method: 'POST',
      json: { ...valid, email: 'not-an-email', date: '2001-01-01', travellers: 40, destination: 'atlantis' },
    })
    assert.equal(response.status, 400)
    const { error } = (await response.json()) as ApiErrorBody
    assert.deepEqual(Object.keys(error.fields ?? {}).sort(), ['date', 'destination', 'email', 'travellers'])
  })

  it('rejects malformed JSON and non-object bodies', async () => {
    assert.equal((await api.request('/bookings', { method: 'POST', body: '{oops', headers: { 'content-type': 'application/json' } })).status, 400)
    assert.equal((await api.request('/bookings', { method: 'POST', json: [1, 2] })).status, 400)
  })
})

describe('reviews from visitors', () => {
  it('stores a review as pending and keeps it off the public page', async () => {
    const response = await api.request('/tours/paris-weekend/reviews', {
      method: 'POST',
      json: { name: 'Вика', city: 'Пермь', rating: 5, text: 'Всё было прекрасно организовано, спасибо команде!' },
    })
    assert.equal(response.status, 201)
    assert.equal(((await response.json()) as { status: string }).status, 'pending')

    const { tour } = (await (await api.request('/tours/paris-weekend')).json()) as { tour: Tour }
    assert.ok(!tour.reviews.some((review) => review.name === 'Вика'))
  })

  it('validates the review', async () => {
    const response = await api.request('/tours/paris-weekend/reviews', {
      method: 'POST',
      json: { name: 'В', city: '', rating: 9, text: 'Коротко' },
    })
    assert.equal(response.status, 400)
    const { error } = (await response.json()) as ApiErrorBody
    assert.deepEqual(Object.keys(error.fields ?? {}).sort(), ['city', 'name', 'rating', 'text'])
  })
})

describe('summary shape', () => {
  it('matches the fields the site renders', async () => {
    const { tours } = (await (await api.request('/tours')).json()) as TourListResponse
    const keys: (keyof TourSummary)[] = ['id', 'slug', 'title', 'keyword', 'country', 'city', 'region', 'days', 'price', 'rating', 'reviewsCount', 'popularity', 'types', 'season', 'summary', 'photo', 'alt']
    assert.deepEqual(Object.keys(tours[0]).sort(), [...keys].sort())
  })
})
