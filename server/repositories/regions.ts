import type { RegionId } from '../../src/types'
import type { DestinationSummary } from '../../src/types/api'
import type { DB } from '../db/connection'

interface RegionRow {
  id: RegionId
  name: string
  tagline: string
  photo: string
  alt: string
  cities: string | null
  tourCount: number
}

/** Regions with their cities and the number of published tours in each. */
export function listDestinations(db: DB): DestinationSummary[] {
  const rows = db
    .prepare(
      `SELECT g.id, g.name, g.tagline, g.photo, g.alt,
              (SELECT group_concat(c.name, '|' ORDER BY c.position) FROM region_cities c WHERE c.region_id = g.id) AS cities,
              (SELECT COUNT(*) FROM tours t WHERE t.region_id = g.id AND t.is_published = 1) AS tourCount
       FROM regions g
       ORDER BY g.sort_order`,
    )
    .all() as RegionRow[]
  return rows.map((row) => ({ ...row, cities: row.cities ? row.cities.split('|') : [] }))
}
