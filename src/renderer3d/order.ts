/** What is drawn after what: the order of the 2D view (render/view.ts). */
export const ORDER = {
  sky: 0,
  spill: 1,
  terraces: 2,
  /** People further away than the stage. */
  farPeople: 3,
  stage: 4,
  stageLight: 5,
  beams: 6,
  haze: 7,
  riser: 8,
  band: 9,
  fog: 10,
  stageFront: 11,
  structures: 12,
  lamps: 12.8,
  people: 13,
  screenGlow: 14,
  air: 15,
  shade: 16,
} as const
