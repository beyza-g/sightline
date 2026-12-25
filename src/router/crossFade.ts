// Cross-fades between the event page and the other screens with the View Transitions API.
// Browsers without it, and people who prefer reduced motion, get the next screen at once.
import { nextTick } from 'vue'
import type { Router } from 'vue-router'

export function addCrossFade(router: Router) {
  let showNext: (() => void) | null = null
  const finish = () => {
    showNext?.()
    showNext = null
  }

  // After the guards and the lazy route code: the old screen stays usable until then.
  router.beforeResolve(async (to, from) => {
    if (!from.matched.length || to.path === from.path) return
    if (to.meta.step !== 'event' && from.meta.step !== 'event') return
    if (!document.startViewTransition) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    finish()
    await new Promise<void>((captured) => {
      const transition = document.startViewTransition(() => {
        captured()
        return new Promise<void>((resolve) => (showNext = resolve))
      })
      // It is skipped in a hidden tab or when the next one starts. The screen changes anyway.
      transition.ready.catch(() => {})
    })
  })
  router.afterEach(async () => {
    await nextTick()
    finish()
  })
  router.onError(finish)
}
