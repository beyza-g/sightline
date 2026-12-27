// What the selectors offer: sections, the rows of a section, and the places in a row.
import { groupAt } from './groups'
import type { Groups } from './groups'
import type { Row, Section, SeatGroup } from './types'
import type { Venue } from './venue'
import { restrictedFrom } from './venue'

export interface SectionOption {
  id: string
  name: string
  price: number
  /** The cheaper restricted seats on sale, or null. */
  restrictedPrice: number | null
  soldOut: boolean
}

export interface RowOption {
  row: Row
  rowIndex: number
  /** Room only with a wheelchair seat in the group. */
  accessibleOnly: boolean
}

/** Every place for a group of this size in a row, by seat number, with the wheelchair seats. */
export function rowGroups(section: Section, rowIndex: number, size: number): SeatGroup[] {
  if (section.soldOut) return []
  return section.rows[rowIndex]!.seats.flatMap(
    (seat) => groupAt(section, rowIndex, seat.index, size, true) ?? [],
  )
}

/** The rows where a group of this size fits. */
export function rowsWithRoom(section: Section, size: number): RowOption[] {
  return section.rows.flatMap((row, rowIndex) => {
    const groups = rowGroups(section, rowIndex, size)
    if (!groups.length) return []
    return [{ row, rowIndex, accessibleOnly: groups.every((group) => group.accessible) }]
  })
}

/** How far along its row a group is, from 0 to 1. */
export const relativePlace = (group: SeatGroup) =>
  (group.startIndex + (group.size - 1) / 2) / (group.row.seats.length - 1)

/** The group in a row that is nearest to a relative place, less than `limit` seats off. */
export function nearestInRow(
  section: Section,
  rowIndex: number,
  size: number,
  relative: number,
  allowAccessible: boolean,
  limit = Infinity,
): SeatGroup | null {
  const count = section.rows[rowIndex]!.seats.length
  const target = relative * (count - 1) - (size - 1) / 2
  let best: SeatGroup | null = null
  let bestOffset = limit
  for (let start = 0; start + size <= count; start++) {
    const next = groupAt(section, rowIndex, start, size, allowAccessible)
    if (next && Math.abs(start - target) < bestOffset) {
      bestOffset = Math.abs(start - target)
      best = next
    }
  }
  return best
}

/**
 * The same relative place in a chosen row, as with ↑ ↓ but however far off. Wheelchair seats only
 * when the group has one already, or when the row has no other room.
 */
export function placeInRow(group: SeatGroup, rowIndex: number): SeatGroup | null {
  const { section, size, accessible } = group
  const find = (allowAccessible: boolean) =>
    nearestInRow(section, rowIndex, size, relativePlace(group), allowAccessible)
  return find(accessible) ?? find(true)
}

/** Where a group starts in a row chosen without a seat: its middle, on wheelchair seats last. */
export function middleOfRow(section: Section, rowIndex: number, size: number): SeatGroup | null {
  return (
    nearestInRow(section, rowIndex, size, 0.5, false) ??
    nearestInRow(section, rowIndex, size, 0.5, true)
  )
}

export function createOptions({ geometry }: Venue, { nearestGroup }: Groups) {
  /** Every section with its prices, and the standing area at the end. */
  function sectionOptions(): SectionOption[] {
    const { pit } = geometry
    return [
      ...geometry.sections.map((section) => ({
        id: section.id,
        name: section.name,
        price: section.price,
        restrictedPrice: restrictedFrom(section),
        soldOut: section.soldOut,
      })),
      { id: 'P', name: pit.name, price: pit.price, restrictedPrice: null, soldOut: pit.soldOut },
    ]
  }

  /** Where a group starts in a section chosen by name: the place nearest to its middle. */
  function placeInSection(section: Section, size: number): SeatGroup | null {
    const { x0, x1, y0, y1 } = section.bounds
    const group = nearestGroup({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, size, section)
    return group?.section === section ? group : null
  }

  return { sectionOptions, placeInSection }
}
