import { groupAt } from './groups'
import type { Groups } from './groups'
import { formatPrice } from './math'
import { nearestInRow, relativePlace } from './options'
import type { Sight } from './sight'
import type { Camera, Direction, Group, SeatGroup } from './types'
import type { Venue } from './venue'

/** Next free group in the same row. direction: -1 = left on screen, 1 = right. */
export function stepSideways(group: SeatGroup, direction: -1 | 1): SeatGroup | null {
  // Seat numbers in "Sağ Yan" run the other way when you face the stage.
  const step = group.section.id === 'R' ? -direction : direction
  const count = group.row.seats.length
  for (
    let start = group.startIndex + step;
    start >= 0 && start + group.size <= count;
    start += step
  ) {
    const next = groupAt(group.section, group.rowIndex, start, group.size, group.accessible)
    if (next) return next
  }
  return null
}

/**
 * One seat, or one step in the standing area, to the side, also where nobody can go. At the end of
 * a row the view leans that way.
 */
export function pointBeside(group: Group, direction: 'left' | 'right') {
  const { x, y, eye } = group
  if (group.pit) return { x: x + PIT_STEPS[direction][0], y, eye }
  const { seats } = group.row
  const i = Math.min(group.startIndex, seats.length - 2)
  const [seat, next] = [seats[i], seats[i + 1]]
  if (!seat || !next) return { x, y, eye }
  const step = (direction === 'right') === (group.section.id !== 'R') ? 1 : -1
  return { x: x + (next.x - seat.x) * step, y: y + (next.y - seat.y) * step, eye }
}

/** Same relative place in the next row that has room, at most 5 seats off. direction: -1 = forward, 1 = back. */
export function stepRow(group: SeatGroup, direction: -1 | 1): SeatGroup | null {
  const { section, size, accessible } = group
  const relative = relativePlace(group)
  for (let r = group.rowIndex + direction; r >= 0 && r < section.rows.length; r += direction) {
    const next = nearestInRow(section, r, size, relative, accessible, 5.5)
    if (next) return next
  }
  return null
}

const PIT_STEPS: Record<Direction, [number, number]> = {
  left: [-1.4, 0],
  right: [1.4, 0],
  forward: [0, -1.4],
  back: [0, 1.4],
}

export function createMoves(
  { geometry }: Venue,
  describeView: Sight['describeView'],
  { recommend, standingGroup }: Groups,
) {
  /** The four step buttons and the arrow keys. null = disabled. */
  function moveGroup(group: Group, direction: Direction): Group | null {
    if (group.pit) {
      const [dx, dy] = PIT_STEPS[direction]
      const x = group.x + dx
      const y = group.y + dy
      const outside = y < 1.5 || Math.hypot(x, y) > 13.3
      const inDesk = Math.abs(x) < 3.1 && y > 10.3
      return outside || inDesk ? null : standingGroup(group.size, x, y)
    }
    if (direction === 'left') return stepSideways(group, -1)
    if (direction === 'right') return stepSideways(group, 1)
    return stepRow(group, direction === 'forward' ? -1 : 1)
  }

  /** "D Blok, sıra 7, koltuk 3–5" */
  function placeLabel(group: Group): string {
    if (group.pit) return geometry.pit.name
    const first = group.seats[0]!.number
    const last = group.seats[group.size - 1]!.number
    return (
      group.section.name +
      ', sıra ' +
      group.row.row +
      ', koltuk ' +
      (group.size > 1 ? first + '–' + last : first)
    )
  }

  /** The three columns of the comparison: the current group (if any) and the suggestions most different from it. */
  function compareList(current: Group | null | undefined, size: number): Group[] {
    let others: Group[] = recommend(size)
      .map((r) => r.group)
      .filter(
        (g, i, list) =>
          (!current || g.key !== current.key) && list.findIndex((o) => o.key === g.key) === i,
      )
    if (current && others.length > 2) {
      const a = describeView(current)
      const difference = (group: Group) => {
        const b = describeView(group)
        return (
          Math.abs(b.azimuth - a.azimuth) / 20 +
          Math.abs(b.distance - a.distance) / 8 +
          Math.abs(group.total - current.total) / current.total
        )
      }
      const mostAlike = others.reduce((x, y) => (difference(y) < difference(x) ? y : x))
      others = others.filter((g) => g !== mostAlike)
    }
    return (current ? [current] : []).concat(others).slice(0, 3)
  }

  /** What makes `other` different from `base`, in words: more than 2.5 m, more than 9 degrees, any price gap. */
  function compareDifferences(base: Group, other: Group): string[] {
    const a = describeView(base)
    const b = describeView(other)
    const words: string[] = []
    if (a.distance - b.distance > 2.5) words.push('daha yakın')
    if (b.distance - a.distance > 2.5) words.push('daha uzak')
    const angle = Math.abs(b.azimuth) - Math.abs(a.azimuth)
    if (angle > 9) words.push('daha açılı')
    if (angle < -9) words.push('daha karşıdan')
    const saving = base.total - other.total
    if (saving)
      words.push(formatPrice(Math.abs(saving)) + (saving > 0 ? ' daha uygun' : ' daha pahalı'))
    return words
  }

  /** Prices already include the service fee; the summary only shows how the total splits. */
  function priceBreakdown(group: Group) {
    const serviceFee = Math.round(group.total * geometry.pricing.serviceFeeShare)
    return { tickets: group.total - serviceFee, serviceFee, total: group.total }
  }

  /** Event page scroll scene: progress 0 (top row) to 1 (standing area). */
  function journeyCamera(progress: number): Camera {
    const y = 35 - 29.5 * progress
    const eye =
      y > 28
        ? 9.85 - (35 - y) * 0.5
        : y > 18
          ? 6.35 - (28 - y) * 0.46
          : Math.max(1.66, 1.75 - (18 - y) * 0.02)
    return {
      x: 3 + 3.6 * Math.sin(progress * 3.1),
      y,
      eye,
      visibleShare: 100,
      nearLimit: 2.4,
    }
  }

  return {
    moveGroup,
    pointBeside,
    placeLabel,
    compareList,
    compareDifferences,
    priceBreakdown,
    journeyCamera,
  }
}
