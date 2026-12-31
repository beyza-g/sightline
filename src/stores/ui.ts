// Layout facts for logic that needs them. CSS container queries do the styling (ADR-4).
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export const MOBILE_WIDTH = 760
export const NARROW_WIDTH = 1180
/** From here the cards of Compare fit beside each other (ADR-19). */
export const COMPARE_COLUMNS_WIDTH = 1024
/** From here the card of the summary fits beside its view (ADR-19). */
export const SUMMARY_CARD_WIDTH = 1024
/** From here the suggestions fit beside a map of at least 480 px (ADR-19). */
export const SUGGEST_BESIDE_WIDTH = 880

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

export const useUiStore = defineStore('ui', () => {
  const width = ref(NARROW_WIDTH + 1)
  const reducedMotion = ref(false)
  const isMobile = computed(() => width.value <= MOBILE_WIDTH)
  const isNarrow = computed(() => width.value <= NARROW_WIDTH)
  /** The suggestions are a panel beside the map, and not the screen of a phone. */
  const suggestsBeside = computed(() => width.value >= SUGGEST_BESIDE_WIDTH)

  /** Follows the width of the app container and the motion setting. Returns the function that stops. */
  function observe(container: HTMLElement) {
    // A hidden or unmeasured container reports 0: keep the last width then.
    const measure = (value: number) => {
      if (value) width.value = value
    }
    measure(container.clientWidth)
    const observer = new ResizeObserver(([entry]) => measure(entry!.contentRect.width))
    observer.observe(container)

    const query = window.matchMedia?.(REDUCED_MOTION)
    const update = () => (reducedMotion.value = !!query?.matches)
    update()
    query?.addEventListener('change', update)

    return () => {
      observer.disconnect()
      query?.removeEventListener('change', update)
    }
  }

  return { width, isMobile, isNarrow, suggestsBeside, reducedMotion, observe }
})
