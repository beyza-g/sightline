// The one engine of the app, outside Vue's reactivity (ADR-2).
import { markRaw } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import { createVenueEngine, type VenueEngine, type VenueGeometry } from '@/engine'

let engine: VenueEngine | null = null

export function useEngine(): VenueEngine {
  if (!engine) {
    engine = markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
    engine.loadImages(venueImageUrls)
  }
  return engine
}
