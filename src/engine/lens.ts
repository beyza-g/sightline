// How wide the seat view has to look, so that it never shows less of the stage than the seat does.
import type { LinkedGeometry, Screen } from './types'

/** A flat picture wider than this stretches its edges too much. Degrees, from side to side. */
export const WIDEST = 110
/** As in the chips: a side screen under this percentage "görünmüyor". */
const SCREEN_SEEN = 8
/** Air beside the outermost thing. */
const MARGIN = 1.04

/** The middle of the stage with its roof, 0 to 11.8 m, in the middle of the picture. */
export const STAGE_CENTRED = { z: 5.9, at: 0.5 }

/** The same for views beside each other on desktop, which share one lens. */
const WIDEST_SHARED = 90

const halfWidth = (degrees: number) => Math.tan((degrees / 2) * (Math.PI / 180))
const LIMIT = halfWidth(WIDEST)

export type SeenScreens = Record<Screen['id'], number>

/**
 * Half the width that the picture needs at one metre in front of the eye: for the towers on both
 * sides of the stage, and for each side screen that the seat sees. The eye looks at the singer.
 */
export function stageReach(
  { towers, screens }: Pick<LinkedGeometry, 'towers' | 'screens'>,
  eye: { x: number; y: number },
  seen: SeenScreens,
) {
  const distance = Math.hypot(eye.x, eye.y + 2.5)
  const [forwardX, forwardY] = [-eye.x / distance, (-2.5 - eye.y) / distance]
  const points = [
    ...towers.flatMap(({ x, y }) => x.flatMap((a) => y.map((b) => [a, b] as const))),
    ...screens
      .filter(({ id }) => seen[id] >= SCREEN_SEEN)
      .flatMap(({ x, y }) => x.map((a) => [a, y] as const)),
  ]
  let reach = 0
  for (const [x, y] of points) {
    const [a, b] = [x - eye.x, y - eye.y]
    const depth = a * forwardX + b * forwardY
    if (depth <= 0) return LIMIT
    reach = Math.max(reach, Math.abs(b * forwardX - a * forwardY) / depth)
  }
  return Math.min(LIMIT, reach * MARGIN)
}

/**
 * One reach for several views: the widest that any of them needs. In boxes of one size they then
 * have the same lens, so a farther seat shows a smaller stage.
 */
export const sharedReach = (reaches: readonly number[]) =>
  Math.min(halfWidth(WIDEST_SHARED), Math.max(...reaches))
