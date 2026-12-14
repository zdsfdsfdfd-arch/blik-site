import type { Tour } from '../../types'
import { europeTours } from './europe'
import { asiaTours } from './asia'
import { americaTours } from './america'
import { middleEastTours } from './middleEast'
import { africaTours } from './africa'
import { oceaniaTours } from './oceania'

/**
 * Bundled catalogue. It seeds the database and is what the site shows before the API
 * answers, or when it runs as a static demo without a server (GitHub Pages).
 */
export const tours: Tour[] = [
  ...europeTours,
  ...asiaTours,
  ...americaTours,
  ...middleEastTours,
  ...africaTours,
  ...oceaniaTours,
]

export function getTourBySlug(slug: string): Tour | undefined {
  return tours.find((tour) => tour.slug === slug)
}
