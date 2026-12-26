// The one engine of the app, outside Vue's reactivity (ADR-2).
import { type EffectScope, getCurrentScope, markRaw, onScopeDispose } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import { createVenueEngine, type VenueEngine, type VenueGeometry } from '@/engine'

let engine: VenueEngine | null = null
/** The effect scopes (components) that use the engine and are still alive. */
const consumers = new Set<EffectScope>()
let requested = false
let frame: number | null = null
let timer: ReturnType<typeof setTimeout> | null = null

// After the next paint: on a slow line the pictures (430 kB) would hold back the screen's
// words and font. The canvases can wait, and say that they are loading.
function scheduleImages({ loadImages }: VenueEngine) {
  if (requested || frame !== null || timer !== null) return
  frame = requestAnimationFrame(() => {
    frame = null
    timer = setTimeout(() => {
      timer = null
      requested = true
      loadImages(venueImageUrls)
    })
  })
}

function cancelImages() {
  if (frame !== null) cancelAnimationFrame(frame)
  if (timer !== null) clearTimeout(timer)
  frame = timer = null
}

/** When the last consumer goes away, a load that has not started is dropped. */
function track() {
  const scope = getCurrentScope()
  if (!scope || consumers.has(scope)) return
  consumers.add(scope)
  onScopeDispose(() => {
    consumers.delete(scope)
    if (consumers.size === 0) cancelImages()
  })
}

export function useEngine(): VenueEngine {
  engine ??= markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
  track()
  scheduleImages(engine)
  return engine
}

import.meta.hot?.dispose(cancelImages)
