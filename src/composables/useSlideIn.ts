// The entry of the panel, the sheets and the demo ticket (spec §2). GSAP moves the DOM only (ADR-5).
import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'

gsap.registerPlugin(CustomEase)
const EASE = CustomEase.create('sightline-out', '.2,.8,.2,1')
export const LAND_EASE = CustomEase.create('sightline-land', '.16,1,.3,1')

export function useSlideIn(
  element: Ref<HTMLElement | null>,
  from: () => gsap.TweenVars,
  duration: number,
  ease: gsap.EaseFunction | string = EASE,
) {
  let media: gsap.MatchMedia | null = null
  onMounted(() => {
    if (!window.matchMedia) return // jsdom
    media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(element.value, { ...from(), duration, ease, clearProps: 'transform' })
    })
  })
  onBeforeUnmount(() => media?.revert())
}
