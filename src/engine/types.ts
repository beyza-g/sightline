export type Range = [number, number]

export interface Category {
  id: string
  name: string
  price: number
  color: string
}

export type SeatState = 'available' | 'restricted' | 'accessible' | 'sold'

/** One entry of geometry.seats, as in the file. */
export interface SeatData {
  id: string
  section: string
  row: number
  number: number
  x: number
  y: number
  elevation: number
  eye: number
  state: SeatState
  restricted: boolean
  accessible: boolean
  visibleShare: number
  price: number
}

export interface Seat extends SeatData {
  sectionRef: Section
  rowRef: Row
  rowIndex: number
  /** Position in the row, from 0. */
  index: number
  /** Same as elevation. */
  z: number
}

export interface RowData {
  row: number
  elevation: number
  /** Curved sections only. */
  radius?: number
}

export interface Row extends RowData {
  z: number
  seats: Seat[]
}

export interface SectionData {
  id: string
  name: string
  category: string
  price: number
  restrictedPrice: number | null
  soldOut: boolean
  tier: string
  shape: string
  /** Curved sections only. */
  angle?: Range
  /** Rectangular sections only. */
  x?: Range
  /** Rectangular sections only. */
  y?: Range
  rows: RowData[]
}

export interface Bounds {
  x0: number
  x1: number
  y0: number
  y1: number
  z: number
}

export interface Section extends SectionData {
  categoryInfo: Category
  rows: Row[]
  bounds: Bounds
}

export interface Box {
  x: Range
  y: Range
  z: Range
}

export interface Blocker extends Box {
  name: string
}

export interface Screen {
  id: 'left' | 'right'
  x: Range
  y: number
  z: Range
}

export interface Pit {
  id: string
  name: string
  category: string
  radius: number
  angle: Range
  capacity: number
  price: number
  restrictedPrice: number | null
  soldOut: boolean
  eye: number
}

/** venue-geometry.json */
export interface VenueGeometry {
  meta: Record<string, unknown>
  stage: Box | { x: Range; y: Range; z: number }
  artist: { x: number; y: number; z: number; height: number }
  backdrop: { x: Range; y: number; z: Range }
  screens: Screen[]
  towers: Box[]
  roof: Box
  desk: { x: Range; y: Range; console: Range; crew: Range; canopy: Range }
  pit: Pit
  categories: Category[]
  pricing: {
    currency: string
    serviceFeeShare: number
    restrictedViewFactor: number
    note: string
  }
  sections: SectionData[]
  seats: SeatData[]
}

/** The engine's own copy of the geometry, with seats linked to rows and sections. */
export interface LinkedGeometry extends Omit<VenueGeometry, 'sections' | 'seats'> {
  sections: Section[]
  seats: Seat[]
}

/** N adjacent seats in one row. */
export interface SeatGroup {
  pit?: undefined
  section: Section
  row: Row
  rowIndex: number
  seats: Seat[]
  startIndex: number
  size: number
  x: number
  y: number
  z: number
  eye: number
  /** The lowest of its seats. */
  visibleShare: number
  total: number
  accessible: boolean
  key: string
}

/** N people standing at one point. */
export interface StandingGroup {
  pit: true
  section: { id: 'P'; name: string; categoryInfo: Category; price: number }
  size: number
  x: number
  y: number
  z: number
  eye: number
  visibleShare: null
  total: number
  key: string
  seats: Seat[]
  accessible?: undefined
}

export type Group = SeatGroup | StandingGroup

/** Anything that can be looked from: a group, or a bare point. */
export interface Place {
  x: number
  y: number
  eye: number
  visibleShare?: number | null
}

export interface LineOfSight {
  mainBlocker: string | null
  screens: Record<Screen['id'], number>
  stageShare: number
}

export interface Chip {
  key: 'distance' | 'angle' | 'sight'
  text: string
  warn?: boolean
}

export type Rating = 'Mükemmel' | 'İyi' | 'Kısıtlı'

export interface View {
  distance: number
  azimuth: number
  visibleShare: number
  chips: Chip[]
  rating: Rating
  score: number
  blockedBy: string | null
  screens: LineOfSight['screens']
}

/** A place for SeatView.go(). */
export interface Camera extends Place {
  visibleShare: number
  nearLimit: number
}

export type Direction = 'left' | 'right' | 'forward' | 'back'

export interface Suggestion {
  title: string
  group: SeatGroup
}

export interface Person {
  x: number
  y: number
  /** Top of the head. */
  z: number
  sprite: number
  flip: boolean
}

export interface StandingPerson extends Person {
  order: number
  seated?: undefined
}

export interface SeatedPerson extends Person {
  seated: true
}

/** [x, y, size, shade] */
export type Tree = [number, number, number, number]
