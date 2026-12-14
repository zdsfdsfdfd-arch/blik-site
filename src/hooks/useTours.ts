import { useEffect, useSyncExternalStore } from 'react'
import { getTourBySlug, tours as bundledTours } from '../data/tours'
import { API_ENABLED, ApiError, apiRequest } from '../lib/api'
import { toSummary } from '../lib/tours'
import type { Tour, TourSummary } from '../types'
import type { TourListResponse } from '../types/api'

/*
 * Tours shared by every component. The bundled catalogue renders instantly; when the API
 * answers, its data (prices, hidden tours, approved reviews) replaces it. If the server is
 * unreachable the site simply keeps the bundled catalogue.
 */

type DetailState =
  | { status: 'ready'; tour: Tour }
  | { status: 'loading'; tour?: undefined }
  | { status: 'not-found'; tour?: undefined }

const listeners = new Set<() => void>()
let list: TourSummary[] = bundledTours.map(toSummary)
let listRequest: Promise<void> | null = null
const details = new Map<string, DetailState>()
const detailRequests = new Set<string>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function loadList() {
  if (!API_ENABLED || listRequest) return
  listRequest = apiRequest<TourListResponse>('/tours', { timeoutMs: 12_000 })
    .then((data) => {
      list = data.tours
      emit()
    })
    .catch((error: Error) => {
      console.warn(`[PLAN] Каталог из API недоступен, показываем встроенные данные: ${error.message}`)
    })
}

function initialDetail(slug: string): DetailState {
  const bundled = getTourBySlug(slug)
  if (bundled) return { status: 'ready', tour: bundled }
  return API_ENABLED ? { status: 'loading' } : { status: 'not-found' }
}

function readDetail(slug: string): DetailState {
  let state = details.get(slug)
  if (!state) {
    state = initialDetail(slug)
    details.set(slug, state)
  }
  return state
}

function loadDetail(slug: string) {
  if (!API_ENABLED || detailRequests.has(slug)) return
  detailRequests.add(slug)
  apiRequest<{ tour: Tour }>(`/tours/${encodeURIComponent(slug)}`, { timeoutMs: 12_000 })
    .then((data) => details.set(slug, { status: 'ready', tour: data.tour }))
    .catch((error: Error) => {
      // A 404 from the API is authoritative: the tour was removed or hidden by staff.
      if (error instanceof ApiError && error.status === 404) details.set(slug, { status: 'not-found' })
      else if (readDetail(slug).status === 'loading') details.set(slug, { status: 'not-found' })
    })
    .finally(emit)
}

/** Published tours for cards, filters and selects. */
export function useTourList(): TourSummary[] {
  useEffect(loadList, [])
  return useSyncExternalStore(subscribe, () => list)
}

/** One tour with all details for the tour page. */
export function useTourDetails(slug: string): DetailState {
  useEffect(() => loadDetail(slug), [slug])
  return useSyncExternalStore(subscribe, () => readDetail(slug))
}

/** Drops cached API data, e.g. after staff edited tours in the admin panel. */
export function invalidateTours() {
  listRequest = null
  details.clear()
  detailRequests.clear()
  emit()
  loadList()
}
