// The scroll story of the event page as numbers (spec §2).
import { clamp } from '@/engine/math'

/** Where the hours sit on the track: the real distances between 19.00 and 23.00. */
export const TRACK = [0, 0.25, 0.5625, 1]

/** Scroll progress 0–1 → c, the current step 0–3. */
export const storyValue = (progress: number) => clamp(3.6 * progress - 0.3, 0, 3)

/** Photo i fades in over the one before it, from c = i - .75 to i - .25. */
export const photoOpacity = (c: number, i: number) =>
  i === 0 ? 1 : clamp((c - i + 0.75) * 2, 0, 1)

/** The text is full within .34 of its step and gone at .5. */
export const textOpacity = (c: number, i: number) => clamp((0.5 - Math.abs(c - i)) / 0.16, 0, 1)

/** The end of the line, which runs from hour to hour. */
export function trackPosition(c: number) {
  const i = Math.min(Math.floor(c), TRACK.length - 2)
  return TRACK[i]! + (TRACK[i + 1]! - TRACK[i]!) * (c - i)
}

/** journeyCamera() starts at y = 35 and ends at 5.5 m. The caption changes at y = 28 and y = 17. */
export function captionAt(progress: number) {
  const y = 35 - 29.5 * progress
  return y > 28 ? 0 : y > 17 ? 1 : 2
}
