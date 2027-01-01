// The word "Sahne" on the flat map of a phone, beside the sight cone of the active place.
import type { Project } from './map'
import { STAGE_X } from './mapShapes'
import { coneEnds } from './plan'

/** The height of its capital, as a share of the font size. */
export const CAPS = 0.7

/** The word's middle is this far from the edges of the stage, beside half of its size. */
const EDGE = 3

/** Where the word has room: in the middle, or at the left (-1) or right (1) end of the stage. */
export type WordSide = -1 | 0 | 1

/**
 * From a seat beside the stage the cone ends on a line across it, from one back corner to the
 * other front corner. The back corner on the far side is then free.
 */
export function wordSide(place: { x: number; y: number }): WordSide {
  const [[ax, ay], [bx, by]] = coneEnds(place)
  if (ax === bx || ay === by) return 0
  return place.x < 0 ? 1 : -1
}

/** The middle of the word, whose box is this large. */
export function wordAt(
  side: WordSide,
  project: Project,
  [width, height]: [width: number, height: number],
): [x: number, y: number] {
  if (!side) {
    const [x, y] = project(0, -5, 1.5)
    return [x, y]
  }
  const [x, y] = project(side * STAGE_X, -10, 1.5)
  return [x - side * (width / 2 + EDGE), y + height / 2 + EDGE]
}
