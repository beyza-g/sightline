// Where the numbered labels of the suggestions go: at the sides of the map, beside their places.
export interface Tag {
  /** The middle of the left end and the height of the middle, in CSS pixels. */
  x: number
  y: number
  width: number
  /** Where the line from the place ends. Default: the nearer end of the label. */
  end?: { x: number; y: number }
}
export interface TagSpot {
  x: number
  y: number
  /** Of its label. */
  width: number
}
export interface TagBox {
  left: number
  right: number
  top: number
  bottom: number
}

export const TAG_HEIGHT = 32
/** Between the middles of two labels on one side: the height of a touch target. */
export const TAG_GAP = 44
const STEP = 6
const AROUND_SPOT = 15 // the dot, and a bit of its line

const covers = (tag: Tag, x: number, y: number, room: number) =>
  x > tag.x - room && x < tag.x + tag.width + room && Math.abs(y - tag.y) < TAG_HEIGHT / 2 + room

/** Do the lines from a to b and from c to d cross? */
function cross(a: TagSpot, b: Tag, c: TagSpot, d: Tag) {
  const side = (p: { x: number; y: number }, q: { x: number; y: number }, x: number, y: number) =>
    Math.sign((q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x))
  const [b1, d1] = [lineEnd(b, a), lineEnd(d, c)]
  return (
    side(a, b1, c.x, c.y) !== side(a, b1, d1.x, d1.y) &&
    side(c, d1, a.x, a.y) !== side(c, d1, b1.x, b1.y)
  )
}

/** Where the line from a place meets its label: the end that is nearer. */
export const lineEnd = (tag: Tag, spot: { x: number }) =>
  tag.end ?? {
    x: spot.x > tag.x + tag.width / 2 ? tag.x + tag.width - 4 : tag.x + 4,
    y: tag.y,
  }

/**
 * The labels with the shortest lines, on the left or right edge of the box. Two labels on one side
 * are at least TAG_GAP apart. None covers a place or the stage, and no two lines cross.
 */
export function placeTags(spots: readonly TagSpot[], box: TagBox, stage: TagBox): Tag[] {
  const rows: number[] = []
  for (let y = box.top + TAG_GAP / 2; y <= box.bottom - TAG_HEIGHT / 2; y += STEP) rows.push(y)

  const options = spots.map((spot) =>
    rows
      .flatMap((y): Tag[] => [
        { x: box.left, y, width: spot.width },
        { x: box.right - spot.width, y, width: spot.width },
      ])
      .filter(
        (tag) =>
          !spots.some(({ x, y }) => covers(tag, x, y, AROUND_SPOT)) && isOffStage(tag, stage),
      )
      .map((tag) => {
        const end = lineEnd(tag, spot)
        return { tag, cost: Math.hypot(end.x - spot.x, end.y - spot.y) }
      })
      .sort((a, b) => a.cost - b.cost),
  )
  return cheapest(spots, options)
}

const isOffStage = (tag: Tag, stage: TagBox) =>
  tag.x > stage.right ||
  tag.x + tag.width < stage.left ||
  tag.y - TAG_HEIGHT / 2 > stage.bottom ||
  tag.y + TAG_HEIGHT / 2 < stage.top

const NEAR = 240 // px from a place to the middle of its label, at most
const NEAR_STEP = 8
const NEAR_OPTIONS = 60 // for each place; more only cost time

/**
 * For a large map: each label close to its place, anywhere in the box. None covers the stage or a
 * point of `keep`, and no line passes under another label.
 */
export function placeNearTags(
  spots: readonly TagSpot[],
  box: TagBox,
  stage: TagBox,
  keep: readonly { x: number; y: number }[],
): Tag[] {
  const options = spots.map((spot) => {
    const all: { tag: Tag; cost: number }[] = []
    for (let dy = -NEAR; dy <= NEAR; dy += NEAR_STEP) {
      for (let dx = -NEAR; dx <= NEAR; dx += NEAR_STEP) {
        const [x, y] = [spot.x + dx - spot.width / 2, spot.y + dy]
        if (x < box.left || x + spot.width > box.right) continue
        if (y - TAG_HEIGHT / 2 < box.top || y + TAG_HEIGHT / 2 > box.bottom) continue
        // Over or under the place the line goes straight up or down.
        const isAcross = Math.abs(dx) < spot.width / 2 - 8
        const tag: Tag = { x, y, width: spot.width, ...(isAcross && { end: { x: spot.x, y } }) }
        if (!isOffStage(tag, stage)) continue
        const end = lineEnd(tag, spot)
        const [ex, ey] = [Math.abs(end.x - spot.x), Math.abs(end.y - spot.y)]
        // Level and upright lines look calmer than slanted ones.
        all.push({ tag, cost: Math.hypot(ex, ey) + Math.min(ex, ey) + Math.abs(dx) * 0.05 })
      }
    }
    all.sort((a, b) => a.cost - b.cost)
    const free: typeof all = []
    for (const option of all) {
      if (free.length === NEAR_OPTIONS) break
      const { tag } = option
      if (spots.some(({ x, y }) => covers(tag, x, y, AROUND_SPOT))) continue
      if (!keep.some(({ x, y }) => covers(tag, x, y, 4))) free.push(option)
    }
    return free
  })
  return cheapest(spots, options, true)
}

/** Does the line from a place to its label pass under another label? */
const passesUnder = (spot: TagSpot, tag: Tag, other: Tag) => {
  const end = lineEnd(tag, spot)
  for (let i = 0; i <= 20; i++) {
    const [x, y] = [spot.x + ((end.x - spot.x) * i) / 20, spot.y + ((end.y - spot.y) * i) / 20]
    if (covers(other, x, y, 2)) return true
  }
  return false
}

/** One option for each place, for the lowest cost together. */
function cheapest(
  spots: readonly TagSpot[],
  options: { tag: Tag; cost: number }[][],
  keepsLinesFree = false,
) {
  let best: Tag[] = []
  let bestCost = Infinity
  const place = (tags: Tag[], cost: number) => {
    const i = tags.length
    if (i === spots.length) {
      best = tags
      bestCost = cost
      return
    }
    for (const option of options[i]!) {
      // The options are in the order of their cost, so the rest is worse.
      if (cost + option.cost >= bestCost) return
      const { tag } = option
      const fits = tags.every((other, j) => {
        const beside = tag.x + tag.width < other.x || other.x + other.width < tag.x
        return (
          (beside || Math.abs(tag.y - other.y) >= TAG_GAP) &&
          !cross(spots[i]!, tag, spots[j]!, other) &&
          !(
            keepsLinesFree &&
            (passesUnder(spots[i]!, tag, other) || passesUnder(spots[j]!, other, tag))
          )
        )
      })
      if (fits) place([...tags, tag], cost + option.cost)
    }
  }
  place([], 0)
  return best
}
