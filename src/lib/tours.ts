import type { RegionId, Tour, TourSummary } from '../types'

/** Value of the booking destination field for a tailor-made route. */
export const CUSTOM_ROUTE = 'custom'
export const CUSTOM_ROUTE_LABEL = 'Индивидуальный маршрут'

export function toSummary(tour: Tour): TourSummary {
  const { id, slug, title, keyword, country, city, region, days, price } = tour
  const { rating, reviewsCount, popularity, types, season, summary, photo, alt } = tour
  return { id, slug, title, keyword, country, city, region, days, price, rating, reviewsCount, popularity, types, season, summary, photo, alt }
}

export function countToursByRegion(list: readonly TourSummary[]): Partial<Record<RegionId, number>> {
  return list.reduce<Partial<Record<RegionId, number>>>((acc, tour) => {
    acc[tour.region] = (acc[tour.region] ?? 0) + 1
    return acc
  }, {})
}

/** Unique countries, sorted for select inputs. */
export function getCountries(list: readonly TourSummary[]): string[] {
  return [...new Set(list.map((tour) => tour.country))].sort((a, b) => a.localeCompare(b, 'ru'))
}

/** Tours from the same region or with overlapping travel types, best matches first. */
export function getRelatedTours<T extends TourSummary>(tour: TourSummary, list: readonly T[], limit = 3): T[] {
  const score = (candidate: TourSummary) =>
    (candidate.region === tour.region ? 2 : 0) +
    candidate.types.filter((type) => tour.types.includes(type)).length
  return list
    .filter((candidate) => candidate.id !== tour.id)
    .sort((a, b) => score(b) - score(a) || b.rating - a.rating)
    .slice(0, limit)
}

/** Human-readable label for a booking destination value (tour slug or "custom"). */
export function destinationLabel(value: string, list: readonly TourSummary[]): string {
  if (value === CUSTOM_ROUTE) return CUSTOM_ROUTE_LABEL
  const tour = list.find((item) => item.slug === value)
  return tour ? `${tour.title} · ${tour.country}` : value
}
