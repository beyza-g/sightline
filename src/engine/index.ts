import { createGroups, fitGroup, groupAt } from './groups'
import { createImages } from './images'
import { createMapView } from './MapView'
import { formatPrice, prefersReducedMotion } from './math'
import { createMoves, stepRow, stepSideways } from './moves'
import { createOptions, middleOfRow, placeInRow, rowGroups, rowsWithRoom } from './options'
import { createMapRenderer } from './render/map'
import { createPlanRenderer } from './render/plan'
import { createStageArt } from './render/stageArt'
import { createViewRenderer } from './render/view'
import { createScene } from './scene'
import { createSeatView } from './SeatView'
import { createSight } from './sight'
import type { VenueGeometry } from './types'
import { createVenue, restrictedFrom } from './venue'

export type { ImageUrls } from './images'
export type {
  MapCamera,
  MapHandlers,
  MapInsets,
  MapPoint,
  MapState,
  ZoomSteps,
  MapView,
} from './MapView'
export type { RowOption, SectionOption } from './options'
export type { Backdrop } from './render/backdrop'
export type { PlanPlace } from './render/plan'
export type { SeatView, SeatViewOptions, ViewPlace, ViewPoint } from './SeatView'
export type * from './types'

/** Logic works at once, also in Node. Each engine has its own geometry copy and caches. */
export function createVenueEngine(source: VenueGeometry) {
  const venue = createVenue(source)
  const { blockers, lineOfSight, describeView } = createSight(venue.geometry)
  const groups = createGroups(venue, describeView)
  const moves = createMoves(venue, describeView, groups)
  const options = createOptions(venue, groups)
  const scene = createScene(venue)
  const images = createImages()
  const art = createStageArt(images)
  const viewRenderer = createViewRenderer({
    geometry: venue.geometry,
    crowd: scene.crowd,
    images,
    art,
  })
  const drawMap = createMapRenderer({ geometry: venue.geometry, scene, art })

  return {
    geometry: venue.geometry,
    sectionsById: venue.sectionsById,
    allSeats: venue.allSeats,
    restrictedFrom,
    blockers,
    lineOfSight,
    describeView,
    fitGroup,
    groupAt,
    stepSideways,
    stepRow,
    ...groups,
    ...moves,
    rowGroups,
    rowsWithRoom,
    placeInRow,
    middleOfRow,
    ...options,
    scene,
    // drawing
    pictures: { art, loaded: images.loaded },
    loadImages: images.loadImages,
    whenReady: images.whenReady,
    SeatView: createSeatView(images, describeView, viewRenderer),
    MapView: createMapView(venue, groups, images, drawMap),
    drawPlan: createPlanRenderer(venue.geometry),
    formatPrice,
    prefersReducedMotion,
  }
}

export type VenueEngine = ReturnType<typeof createVenueEngine>
