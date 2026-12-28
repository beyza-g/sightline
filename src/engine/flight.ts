// The way of the camera to the first seat of a page load: from high and far back, down to the seat.
import { lerp } from './math'
import type { ViewCamera } from './render/shot'
import type { Place } from './types'

/** ms. With the first frame it stays under 1.2 s. */
export const FLIGHT_TIME = 1150

/** The point the camera looks at, as in shot.ts: the singer, 4.3 m up. */
const AIM = { y: -2.5, z: 4.3 }
/** Metres from the stage at the start, behind the last row. The small picture of a phone is closer. */
const FAR = { desktop: 48, phone: 42 }
export type FlightStart = keyof typeof FAR
/** At the start the picture sits lower by this share of its height: less of the dark ground shows. */
const DROP = 0.07
/** Metres up for each metre of distance at the start: never looks steeply down. */
const SLOPE = 0.28
/** From the side sections it starts further round to the front, where the stage is seen better. */
const SWING = 0.7

/** The camera at a share of the way, 0 to 1. At 1 it is exactly at the place. */
export function flightCamera(
  place: Pick<Place, 'x' | 'y' | 'eye'>,
  start: FlightStart,
  share: number,
): ViewCamera {
  const { x, y, eye } = place
  if (share >= 1) return { x, y, eye }
  const left = 1 - share
  const distance = lerp(Math.hypot(x, y - AIM.y), FAR[start], left)
  const angle = Math.atan2(x, y - AIM.y) * lerp(1, SWING, left)
  return {
    x: Math.sin(angle) * distance,
    y: AIM.y + Math.cos(angle) * distance,
    // It stays high at first and comes down at the end, over the rows behind the seat.
    eye: lerp(eye, AIM.z + SLOPE * FAR[start], 1 - Math.pow(share, 2.3)),
    drop: DROP * left,
    // Gone at the seat, whose picture has no fade.
    softHorizon: Math.min(1, left * 4),
  }
}
