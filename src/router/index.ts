import { PRODUCT } from '@/brand'
import { createRouter, createWebHistory, type RouteRecordRaw, type RouterHistory } from 'vue-router'

import { addCrossFade } from './crossFade'

declare module 'vue-router' {
  interface RouteMeta {
    /** The spec §3 "step": the route is its only source. */
    step?: 'event' | 'venue' | 'sum' | 'done'
    /** Opening it without a selection redirects to /mekan. */
    needsSelection?: boolean
    /** The tab title, before the product name. */
    title?: string
    /** Without the app frame (development pages). */
    bare?: boolean
  }
}

export const routes: RouteRecordRaw[] = [
  { path: '/', component: () => import('@/views/EventView.vue'), meta: { step: 'event' } },
  {
    path: '/mekan',
    component: () => import('@/views/VenueView.vue'),
    meta: { step: 'venue', title: 'Venue' },
  },
  {
    path: '/ozet',
    component: () => import('@/views/SummaryView.vue'),
    meta: { step: 'sum', title: 'Summary', needsSelection: true },
  },
  {
    path: '/onay',
    component: () => import('@/views/ConfirmationView.vue'),
    meta: { step: 'done', title: 'Confirmation', needsSelection: true },
  },
  ...(import.meta.env.DEV
    ? [
        { path: '/dev/view', component: () => import('@/dev/DevView.vue'), meta: { bare: true } },
        { path: '/dev/map', component: () => import('@/dev/DevMap.vue'), meta: { bare: true } },
      ]
    : []),
  { path: '/:unknown(.*)*', redirect: '/' },
]

/** `load` opens a path as a new page. */
export function createAppRouter(
  history: RouterHistory,
  load = (path: string) => window.location.assign(path),
) {
  const router = createRouter({
    history,
    routes,
    // Back to the event page returns to the same point of the story.
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  })

  // The store brings the engine with it, so it is imported only when a route needs it.
  router.beforeEach(async (to) => {
    if (!to.meta.needsSelection) return true
    const { useFlowStore } = await import('@/stores/flow')
    return useFlowStore().selection ? true : '/mekan'
  })

  router.afterEach((to, _from, failure) => {
    if (failure) return
    document.title = to.meta.title ? `${to.meta.title} · ${PRODUCT}` : PRODUCT
  })

  // The code of a screen can be gone after a new version, and Safari keeps a failed import until the
  // page is loaded again: the button would stay dead. A page load gets the new code, and the choice
  // is kept (keepFlow.ts). Not for the first screen, or it would load forever, and not offline.
  router.onError((_error, to, from) => {
    if (from.matched.length && navigator.onLine) load(router.resolve(to).href)
  })

  addCrossFade(router)
  return router
}

export default createAppRouter(createWebHistory(import.meta.env.BASE_URL))
