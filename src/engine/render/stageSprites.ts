import type { Images } from '../images'
import { createBandFigures } from './figures'
import { drawScreenFeed } from './screenFeed'

/** The drawn band and the side screen picture, shared by the preview and the map. */
export function createStageSprites(images: Images) {
  // Drawn once, when the haze image has settled.
  let screenFeed: HTMLCanvasElement | undefined
  images.whenReady(() => (screenFeed = drawScreenFeed(images.loaded.haze)))
  return { bandFigures: createBandFigures(), getScreenFeed: () => screenFeed }
}

export type StageSprites = ReturnType<typeof createStageSprites>
