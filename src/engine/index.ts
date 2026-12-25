import { createGroups, fitGroup, groupAt } from './groups'
import { createImages } from './images'
import { formatPrice, prefersReducedMotion } from './math'
import { createMoves, stepRow, stepSideways } from './moves'
import { createPlanRenderer } from './render/plan'
import { createViewRenderer } from './render/view'
import { createScene } from './scene'
import { createSeatView } from './SeatView'
import { createSight } from './sight'
import type { VenueGeometry } from './types'
import { createVenue } from './venue'

export type { ImageUrls } from './images'
export type { PlanPlace } from './render/plan'
export type { SeatView, SeatViewOptions, ViewPlace } from './SeatView'
export type * from './types'

/** Logic works at once, also in Node. Each engine has its own geometry copy and caches. */
export function createVenueEngine(source: VenueGeometry) {
  const venue = createVenue(source)
  const { lineOfSight, describeView } = createSight(venue.geometry)
  const groups = createGroups(venue, describeView)
  const moves = createMoves(venue, describeView, groups)
  const scene = createScene(venue)
  const images = createImages()
  const renderView = createViewRenderer({
    geometry: venue.geometry,
    crowd: scene.crowd,
    images,
  })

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
    scene,
    // drawing
    loadImages: images.loadImages,
    whenReady: images.whenReady,
    SeatView: createSeatView(images, describeView, renderView),
    drawPlan: createPlanRenderer(venue.geometry),
    formatPrice,
    prefersReducedMotion,
  }
}

export type VenueEngine = ReturnType<typeof createVenueEngine>
