import { azimuthOf, isRestrictedView } from './sight'
import type { Bounds, Category, LinkedGeometry, Section, VenueGeometry } from './types'

export const PIT_BOUNDS: Bounds = { x0: -14, x1: 14, y0: -1, y1: 14.5, z: 0 }

/** Copies the geometry and links the flat seat list to its sections and rows. */
export function createVenue(source: VenueGeometry) {
  const geometry = JSON.parse(JSON.stringify(source)) as LinkedGeometry
  const categoriesById: Record<string, Category> = Object.fromEntries(
    geometry.categories.map((c) => [c.id, c]),
  )
  const allSeats = geometry.seats
  const sectionsById: Record<string, Section> = {}

  for (const section of geometry.sections) {
    sectionsById[section.id] = section
    section.categoryInfo = categoriesById[section.category]!
    section.rows.forEach((row) => {
      row.z = row.elevation
      row.seats = []
    })
  }
  for (const seat of allSeats) {
    const section = sectionsById[seat.section]!
    const rowIndex = section.rows.findIndex((r) => r.row === seat.row)
    const row = section.rows[rowIndex]!
    seat.sectionRef = section
    seat.rowRef = row
    seat.rowIndex = rowIndex
    seat.index = row.seats.length
    seat.z = seat.elevation
    // Not in the prototype (ADR-13): the data restricts hidden views only, not the side angles.
    if (isRestrictedView(seat.visibleShare, Math.abs(azimuthOf(seat.x, seat.y)))) {
      seat.restricted = true
      seat.price = section.restrictedPrice!
      if (seat.state === 'available') seat.state = 'restricted'
    }
    row.seats.push(seat)
  }

  // Bounding box of each section, with a 0.6 m margin. The map camera frames this box.
  for (const section of geometry.sections) {
    const seats = section.rows.flatMap((r) => r.seats)
    const xs = seats.map((s) => s.x)
    const ys = seats.map((s) => s.y)
    section.bounds = {
      x0: Math.min(...xs) - 0.6,
      x1: Math.max(...xs) + 0.6,
      y0: Math.min(...ys) - 0.6,
      y1: Math.max(...ys) + 0.6,
      z: seats.reduce((sum, s) => sum + s.z, 0) / seats.length,
    }
  }

  return { geometry, categoriesById, sectionsById, allSeats }
}

export type Venue = ReturnType<typeof createVenue>

/** The price of the restricted-view seats on sale in a section, or null when it has none. */
export function restrictedFrom(section: Section): number | null {
  if (section.soldOut) return null
  const onSale = section.rows.some((row) => row.seats.some((seat) => seat.state === 'restricted'))
  return onSale ? section.restrictedPrice : null
}
