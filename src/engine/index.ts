import { createGroups, fitGroup, groupAt } from './groups'
import { createImages } from './images'
import { sharedReach, stageReach } from './lens'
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
import type { Place, VenueGeometry } from './types'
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
export { coneEnds, type PlanPlace } from './render/plan'
export type { FlightStart } from './flight'
export { priceDifference, RATING_LEVEL, ratingStep } from './compare'
export { lineEnd, placeNearTags, placeTags, TAG_HEIGHT, type Tag } from './tags'
export type { Covered, SeatView, SeatViewOptions, ViewPlace, ViewPoint } from './SeatView'
export type * from './types'

/** Logic works at once, also in Node. Each engine has its own geometry copy and caches. */
export function createVenueEngine(source: VenueGeometry) {
  const venue = createVenue(source)
  const { lineOfSight, describeView } = createSight(venue.geometry)
  const groups = createGroups(venue, describeView)
  const moves = createMoves(venue, describeView, groups)
  const options = createOptions(venue, groups)
  const scene = createScene(venue)
  const images = createImages()
  const art = createStageArt(images)
  const renderView = createViewRenderer({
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
    loadImages: images.loadImages,
    whenReady: images.whenReady,
    /** Short steps that make the first picture of a SeatView quick. After whenReady. */
    prepareView: renderView.prepare,
    SeatView: createSeatView(venue.geometry, images, describeView, renderView),
    MapView: createMapView(venue, groups, images, drawMap),
    drawPlan: createPlanRenderer(venue.geometry),
    /** The lens for the views of these places beside each other (ADR-19). */
    sharedReach: (places: readonly Place[]) =>
      sharedReach(
        places.map((place) => stageReach(venue.geometry, place, describeView(place).screens)),
      ),
    formatPrice,
    prefersReducedMotion,
  }
}

export type VenueEngine = ReturnType<typeof createVenueEngine>
