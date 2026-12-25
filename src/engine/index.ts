import { createGroups, fitGroup, groupAt } from './groups'
import { createImages } from './images'
import { createMapView } from './MapView'
import { formatPrice, prefersReducedMotion } from './math'
import { createMoves, stepRow, stepSideways } from './moves'
import { createMapRenderer } from './render/map'
import { createPlanRenderer } from './render/plan'
import { createStageSprites } from './render/stageSprites'
import { createViewRenderer } from './render/view'
import { createScene } from './scene'
import { createSeatView } from './SeatView'
import { createSight } from './sight'
import type { VenueGeometry } from './types'
import { createVenue, restrictedFrom } from './venue'

export type { ImageUrls } from './images'
export type { MapCamera, MapHandlers, MapInsets, MapPoint, MapState, MapView } from './MapView'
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
  const sprites = createStageSprites(images)
  const renderView = createViewRenderer({
    geometry: venue.geometry,
    crowd: scene.crowd,
    images,
    sprites,
  })
  const drawMap = createMapRenderer({ geometry: venue.geometry, scene, images, sprites })

  return {
    geometry: venue.geometry,
    sectionsById: venue.sectionsById,
    allSeats: venue.allSeats,
    restrictedFrom,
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
    MapView: createMapView(venue, groups, images, drawMap),
    drawPlan: createPlanRenderer(venue.geometry),
    formatPrice,
    prefersReducedMotion,
  }
}

export type VenueEngine = ReturnType<typeof createVenueEngine>
