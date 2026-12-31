// Where the numbered labels of the suggestions go: at the sides of the map, beside their places.
export interface Tag {
  /** The middle of the left end and the height of the middle, in CSS pixels. */
  x: number
  y: number
  width: number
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
export const lineEnd = (tag: Tag, spot: { x: number }) => ({
  x: spot.x > tag.x + tag.width / 2 ? tag.x + tag.width - 4 : tag.x + 4,
  y: tag.y,
})

/**
 * The labels with the shortest lines, on the left or right edge of the box. Two labels on one side
 * are at least TAG_GAP apart. None covers a place or the stage, and no two lines cross.
 */
export function placeTags(spots: readonly TagSpot[], box: TagBox, stage: TagBox): Tag[] {
  let best: Tag[] = []
  let bestCost = Infinity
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
          !spots.some(({ x, y }) => covers(tag, x, y, AROUND_SPOT)) &&
          (tag.x > stage.right ||
            tag.x + tag.width < stage.left ||
            tag.y - TAG_HEIGHT / 2 > stage.bottom ||
            tag.y + TAG_HEIGHT / 2 < stage.top),
      )
      .map((tag) => {
        const end = lineEnd(tag, spot)
        return { tag, cost: Math.hypot(end.x - spot.x, end.y - spot.y) }
      })
      .sort((a, b) => a.cost - b.cost),
  )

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
          !cross(spots[i]!, tag, spots[j]!, other)
        )
      })
      if (fits) place([...tags, tag], cost + option.cost)
    }
  }
  place([], 0)
  return best
}
