// The key cameras of docs/plan.md §4. A place is a [method, ...args] call, resolved on each engine.
export type PlaceRef =
  { seat: string; size: number } | { standing: [size: number, x: number, y: number] }

export interface PlaceCamera {
  name: string
  kind: 'view' | 'plan'
  place: PlaceRef
  lines?: boolean
  /** The lens for the whole stage, in a box of this size (ADR-19). CSS pixels. */
  whole?: [width: number, height: number]
  /** The stage halfway up, as in Compare. */
  centred?: boolean
  /** The places beside it in Compare on desktop, which share its lens. */
  beside?: PlaceRef[]
  /** Of a plan, in CSS pixels. Default: the plan of the seat panel. */
  box?: [width: number, height: number]
  /** Pixels at the bottom that the ticket covers. */
  coveredBottom?: number
}

export interface MapCamera {
  name: string
  kind: 'map'
  /** CSS pixels. */
  size: [width: number, height: number]
  sectionId?: string
  /** The selected place. */
  place?: PlaceRef
  /** Covered by the seat panel. */
  insetRight?: number
  /** Hover this seat, with a group of this size. */
  hover?: { seat: string; size: number }
  /** The suggestions of a group of this size, above their sheet or beside their panel. */
  suggestions?: {
    size: number
    insetTop: number
    insetBottom: number
    /** The place with the sight cone. Default: the first. */
    active?: number
    /** On the drawn venue, as on desktop. */
    drawn?: boolean
  }
}

export type Camera = PlaceCamera | MapCamera

const D7 = { seat: 'D7-4', size: 3 }
const L4 = { seat: 'L4-6', size: 2 }
const C8 = { seat: 'C8-11', size: 2 }
const L1 = { seat: 'L1-10', size: 2 }
const I12 = { seat: 'I12-5', size: 8 }
const DESKTOP: [number, number] = [1440, 900]

export const CAMERAS: Camera[] = [
  { name: 'view-D7-4', kind: 'view', place: D7 },
  { name: 'view-H11-12', kind: 'view', place: { seat: 'H11-12', size: 3 } },
  { name: 'view-F11-4', kind: 'view', place: { seat: 'F11-4', size: 3 } },
  { name: 'view-L4-6', kind: 'view', place: L4 },
  { name: 'view-pit-0-5', kind: 'view', place: { standing: [2, 0, 5] } },
  { name: 'view-D7-4-lines', kind: 'view', place: D7, lines: true },
  { name: 'plan-D7-4', kind: 'plan', place: D7 },
  { name: 'plan-L4-6', kind: 'plan', place: L4 },
  { name: 'map-overview-desktop', kind: 'map', size: DESKTOP },
  { name: 'map-overview-mobile', kind: 'map', size: [390, 844] },
  {
    name: 'map-section-D-selection',
    kind: 'map',
    size: DESKTOP,
    sectionId: 'D',
    place: D7,
    insetRight: 420,
  },
  {
    name: 'map-section-P-standing',
    kind: 'map',
    size: DESKTOP,
    sectionId: 'P',
    place: { standing: [2, 0, 5] },
  },
  // Not in the plan: the ghost capsule and its tooltip, which no other camera draws.
  {
    name: 'map-section-D-hover',
    kind: 'map',
    size: DESKTOP,
    sectionId: 'D',
    hover: { seat: 'D7-4', size: 3 },
  },
  // The phone screens of ADR-19: Compare, the ticket, and the map of the suggestions.
  { name: 'view-whole-C8-small', kind: 'view', place: C8, whole: [171, 169], centred: true },
  { name: 'view-whole-C8-ticket', kind: 'view', place: C8, whole: [390, 643], coveredBottom: 318 },
  { name: 'view-whole-L1-ticket', kind: 'view', place: L1, whole: [390, 643], coveredBottom: 318 },
  {
    name: 'map-suggestions-mobile',
    kind: 'map',
    size: [390, 643],
    suggestions: { size: 2, insetTop: 56, insetBottom: 389 },
  },
  {
    name: 'map-suggestions-mobile-side',
    kind: 'map',
    size: [390, 643],
    suggestions: { size: 2, insetTop: 56, insetBottom: 389, active: 2 },
  },
  // The desktop screens of ADR-19. The map without what the panel covers.
  {
    name: 'map-suggestions-desktop',
    kind: 'map',
    size: [920, 703],
    suggestions: { size: 2, insetTop: 76, insetBottom: 20, drawn: true },
  },
  {
    name: 'map-suggestions-desktop-side',
    kind: 'map',
    size: [760, 623],
    suggestions: { size: 2, insetTop: 76, insetBottom: 20, active: 2, drawn: true },
  },
  { name: 'view-whole-L1-card', kind: 'view', place: L1, whole: [262, 204] },
  {
    name: 'view-compare-C8',
    kind: 'view',
    place: C8,
    whole: [448, 322],
    centred: true,
    beside: [L1],
  },
  {
    name: 'view-compare-L1',
    kind: 'view',
    place: L1,
    whole: [448, 322],
    centred: true,
    beside: [C8],
  },
  { name: 'plan-C8-small', kind: 'plan', place: C8, box: [90, 48] },
  { name: 'view-whole-C8-summary', kind: 'view', place: C8, whole: [824, 515] },
  { name: 'view-whole-C8-summary-phone', kind: 'view', place: C8, whole: [358, 205] },
  { name: 'view-whole-C8-confirm', kind: 'view', place: C8, whole: [1440, 516], coveredBottom: 4 },
  {
    name: 'view-whole-I12-confirm',
    kind: 'view',
    place: I12,
    whole: [1280, 458],
    coveredBottom: 26,
  },
]
