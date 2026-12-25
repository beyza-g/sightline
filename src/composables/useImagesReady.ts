// Whether the engine's pictures have settled. Until then its canvases stay dark.
import { ref } from 'vue'

import { useEngine } from './useEngine'

export function useImagesReady() {
  const ready = ref(false)
  useEngine().whenReady(() => (ready.value = true))
  return ready
}
