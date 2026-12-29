// Reports how far a tall section with a sticky stage has been scrolled, from 0 to 1 (ADR-5).
// The stage sticks with CSS, so nothing is pinned or moved by script. Off with reduced motion.
import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { gsap } from 'gsap'
import type { ScrollTrigger as Trigger } from 'gsap/ScrollTrigger'

import { loadPart } from '@/missingCode'

export function useScrollScene(
  section: Ref<HTMLElement | null>,
  onProgress: (progress: number) => void,
) {
  let media: gsap.MatchMedia | null = null
  let left = false
  onMounted(async () => {
    if (!window.matchMedia) return // jsdom
    // Not needed for the first screen, so it does not delay it.
    const part = await loadPart('scroll', () => import('gsap/ScrollTrigger')).catch(() => null)
    if (left || !part) return
    const { ScrollTrigger } = part
    gsap.registerPlugin(ScrollTrigger)
    media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const update = (trigger: Trigger) => onProgress(trigger.progress)
      ScrollTrigger.create({
        trigger: section.value,
        // The stage starts to stick under the ribbon and lets go at the end of the section.
        start: () => {
          const stage = section.value!.firstElementChild!
          return `top top+=${parseFloat(getComputedStyle(stage).top) || 0}`
        },
        end: 'bottom bottom',
        onUpdate: update,
        onRefresh: update,
      })
    })
  })
  onBeforeUnmount(() => {
    left = true
    media?.revert()
  })
}
