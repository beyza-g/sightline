// The one engine of the app, outside Vue's reactivity (ADR-2).
import { markRaw } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import { createVenueEngine, type VenueEngine, type VenueGeometry } from '@/engine'

let engine: VenueEngine | null = null

export function useEngine(): VenueEngine {
  if (!engine) {
    engine = markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
    // After the next paint: on a slow line the pictures (430 kB) would hold back the screen's
    // words and font. The canvases can wait, and say that they are loading.
    const { loadImages } = engine
    requestAnimationFrame(() => setTimeout(() => loadImages(venueImageUrls)))
  }
  return engine
}
