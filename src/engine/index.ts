import { createGroups, fitGroup, groupAt } from './groups'
import { formatPrice, prefersReducedMotion } from './math'
import { createMoves, stepRow, stepSideways } from './moves'
import { createScene } from './scene'
import { createSight } from './sight'
import type { VenueGeometry } from './types'
import { createVenue } from './venue'

export type * from './types'

/** Logic works at once, also in Node. Each engine has its own geometry copy and caches. */
export function createVenueEngine(source: VenueGeometry) {
  const venue = createVenue(source)
  const { lineOfSight, describeView } = createSight(venue.geometry)
  const groups = createGroups(venue, describeView)
  const moves = createMoves(venue, describeView, groups)

  return {
    geometry: venue.geometry,
    sectionsById: venue.sectionsById,
    allSeats: venue.allSeats,
    lineOfSight,
    describeView,
    fitGroup,
    groupAt,
    stepSideways,
    stepRow,
    ...groups,
    ...moves,
    scene: createScene(venue),
    formatPrice,
    prefersReducedMotion,
  }
}

export type VenueEngine = ReturnType<typeof createVenueEngine>
