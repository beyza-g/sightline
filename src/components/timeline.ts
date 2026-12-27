// The scroll story of the event page as numbers (spec §2, ADR-11).

/** Where the hours sit on the track: the real distances between 19.00 and 23.00. */
export const TRACK = [0, 0.25, 0.5625, 1]

/** Scroll progress 0–1 → the one hour that shows, 0–3. It changes at 2/9, 1/2 and 7/9. */
export function activeStep(progress: number) {
  if (progress < 2 / 9) return 0
  if (progress < 1 / 2) return 1
  return progress < 7 / 9 ? 2 : 3
}

/** journeyCamera() starts at y = 35 and ends at 5.5 m. The caption changes at y = 28 and y = 17. */
export function captionAt(progress: number) {
  const y = 35 - 29.5 * progress
  return y > 28 ? 0 : y > 17 ? 1 : 2
}
