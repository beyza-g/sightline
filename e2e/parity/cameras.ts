// The key cameras of docs/plan.md §4. A place is a [method, ...args] call, resolved on each engine.
export type PlaceRef =
  { seat: string; size: number } | { standing: [size: number, x: number, y: number] }

export interface Camera {
  name: string
  kind: 'view' | 'plan'
  place: PlaceRef
  lines?: boolean
}

const D7 = { seat: 'D7-4', size: 3 }
const L4 = { seat: 'L4-6', size: 2 }

export const CAMERAS: Camera[] = [
  { name: 'view-D7-4', kind: 'view', place: D7 },
  { name: 'view-H11-12', kind: 'view', place: { seat: 'H11-12', size: 3 } },
  { name: 'view-F11-4', kind: 'view', place: { seat: 'F11-4', size: 3 } },
  { name: 'view-L4-6', kind: 'view', place: L4 },
  { name: 'view-pit-0-5', kind: 'view', place: { standing: [2, 0, 5] } },
  { name: 'view-D7-4-lines', kind: 'view', place: D7, lines: true },
  { name: 'plan-D7-4', kind: 'plan', place: D7 },
  { name: 'plan-L4-6', kind: 'plan', place: L4 },
]

/** These need render/map.ts and MapView (session 3b). */
export const MAP_CAMERAS = [
  'map-overview-desktop',
  'map-overview-mobile',
  'map-section-D-selection',
  'map-section-P-standing',
]
