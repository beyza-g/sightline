import type { Sight } from './sight'
import type { Seat, SeatGroup, Section, StandingGroup, Suggestion, View } from './types'
import type { Venue } from './venue'

// Accessible seats are offered only when the person clicks one of them (allowAccessible).
export const isBookable = (seat: Seat, allowAccessible?: boolean) =>
  seat.state === 'available' ||
  seat.state === 'restricted' ||
  (!!allowAccessible && seat.state === 'accessible')

export function makeGroup(seats: Seat[]): SeatGroup {
  // The camera sits at the middle of the group: on the middle seat, or between the two middle seats.
  const middleA = seats[(seats.length - 1) >> 1]!
  const middleB = seats[seats.length >> 1]!
  const first = seats[0]!
  return {
    section: middleA.sectionRef,
    row: middleA.rowRef,
    rowIndex: middleA.rowIndex,
    seats,
    startIndex: first.index,
    size: seats.length,
    x: (middleA.x + middleB.x) / 2,
    y: (middleA.y + middleB.y) / 2,
    z: middleA.z,
    eye: middleA.eye,
    visibleShare: Math.min(...seats.map((s) => s.visibleShare)), // the worst seat decides
    total: seats.reduce((sum, s) => sum + s.price, 0), // a group can mix full and restricted prices
    accessible: seats.some((s) => s.state === 'accessible'),
    key: first.id + 'x' + seats.length,
  }
}

/** The group that starts at startIndex in a row, or null when one of its seats is not free. */
export function groupAt(
  section: Section,
  rowIndex: number,
  startIndex: number,
  size: number,
  allowAccessible?: boolean,
): SeatGroup | null {
  const rowSeats = section.rows[rowIndex]!.seats
  if (startIndex < 0 || startIndex + size > rowSeats.length) return null
  const seats = rowSeats.slice(startIndex, startIndex + size)
  return seats.every((s) => isBookable(s, allowAccessible)) ? makeGroup(seats) : null
}

/** GROUP FIT: the group that contains this seat and is centred on it as closely as possible, or null. */
export function fitGroup(seat: Seat, size: number): SeatGroup | null {
  const allowAccessible = seat.state === 'accessible'
  if (!isBookable(seat, allowAccessible)) return null
  let best: SeatGroup | null = null
  let bestOffset = 99
  for (let start = seat.index - size + 1; start <= seat.index; start++) {
    const group = groupAt(seat.sectionRef, seat.rowIndex, start, size, allowAccessible)
    if (!group) continue
    const offset = Math.abs(start + (size - 1) / 2 - seat.index)
    if (offset < bestOffset - 0.01) {
      bestOffset = offset
      best = group
    }
  }
  return best
}

export function createGroups(
  { geometry, categoriesById }: Venue,
  describeView: Sight['describeView'],
) {
  const { pit } = geometry
  const groupCache: Record<number, SeatGroup[]> = {}

  /** Every possible group of this size, without accessible seats and sold-out sections. */
  function allGroups(size: number): SeatGroup[] {
    const cached = groupCache[size]
    if (cached) return cached
    const groups: SeatGroup[] = []
    for (const section of geometry.sections) {
      if (section.soldOut) continue
      section.rows.forEach((row, rowIndex) => {
        for (let start = 0; start + size <= row.seats.length; start++) {
          const group = groupAt(section, rowIndex, start, size, false)
          if (group) groups.push(group)
        }
      })
    }
    return (groupCache[size] = groups)
  }

  /** NEAREST FIT: the closest group on the floor plan. With a section, looks there first, then everywhere. */
  function nearestGroup(
    point: { x: number; y: number },
    size: number,
    section?: Section | null,
  ): SeatGroup | null {
    let best: SeatGroup | null = null
    let bestDistance = 1e9
    for (const group of allGroups(size)) {
      if (section && group.section !== section) continue
      const d = Math.hypot(group.x - point.x, group.y - point.y)
      if (d < bestDistance) {
        bestDistance = d
        best = group
      }
    }
    return best || (section ? nearestGroup(point, size) : null)
  }

  /** The standing area has no seat numbers: a group is N people at one point. */
  const standingGroup = (size: number, x: number, y: number): StandingGroup => ({
    pit: true,
    section: { id: 'P', name: pit.name, categoryInfo: categoriesById.P!, price: pit.price },
    size,
    x,
    y,
    z: 0,
    eye: pit.eye,
    visibleShare: null,
    total: size * pit.price,
    key: 'P' + x.toFixed(1) + ',' + y.toFixed(1) + 'x' + size,
    seats: [],
  })

  /** "Bana öner": best view, balanced, best price. */
  function recommend(size: number): Suggestion[] {
    type Option = { group: SeatGroup; view: View }
    const options: Option[] = allGroups(size).map((group) => ({ group, view: describeView(group) }))
    if (!options.length) return []
    const highest = (list: Option[], value: (o: Option) => number) =>
      list.reduce((a, b) => (value(b) > value(a) ? b : a))

    const best = highest(options, (o) => o.view.score)
    // Balanced: cheaper than the best one and not restricted. 9.000 ₺ per person weighs as much as 1 point of score.
    const cheaper = options.filter(
      (o) => o.group.total < best.group.total && o.view.rating !== 'Kısıtlı',
    )
    const balanced = cheaper.length
      ? highest(cheaper, (o) => o.view.score - o.group.total / size / 9000)
      : null
    // Best price: the best view among the groups with the lowest total.
    const lowest = Math.min(...options.map((o) => o.group.total))
    const cheapest = highest(
      options.filter((o) => o.group.total === lowest),
      (o) => o.view.score,
    )

    const picks: [string, Option | null][] = [
      ['En iyi görüş', best],
      ['Dengeli', balanced],
      ['En uygun fiyat', cheapest],
    ]
    return picks.flatMap(([title, option]) => (option ? [{ title, group: option.group }] : []))
  }

  /**
   * Where to send a group from a sold-out section: the section opposite it, with the same price and
   * distance, or the section of the nearest place when the group does not fit there.
   */
  function alternativeTo(section: Section, size: number): Section | null {
    const span = (s: Section) => s.angle ?? s.x!
    const opposite = geometry.sections.find(
      (s) =>
        s !== section &&
        s.category === section.category &&
        span(s)[0] === -span(section)[1] &&
        span(s)[1] === -span(section)[0],
    )
    if (opposite && allGroups(size).some((g) => g.section === opposite)) return opposite
    const { x0, x1, y0, y1 } = section.bounds
    return nearestGroup({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, size)?.section ?? null
  }

  return { allGroups, nearestGroup, standingGroup, recommend, alternativeTo }
}

export type Groups = ReturnType<typeof createGroups>
