import { PRODUCT, SITE_TITLE } from '@/brand'
import { loadCode, missing, onLoaded, onMissing } from '@/missingCode'
import { createRouter, createWebHistory, type RouteRecordRaw, type RouterHistory } from 'vue-router'

import { addCrossFade } from './crossFade'

declare module 'vue-router' {
  interface RouteMeta {
    /** The spec §3 "step": the route is its only source. */
    step?: 'event' | 'venue' | 'sum' | 'done'
    /** Opening it without a selection redirects to /mekan. */
    needsSelection?: boolean
    /** The tab title, before the product name. Without one, the site's title. */
    title?: string
    /** Without the app frame (development pages). */
    bare?: boolean
  }
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => loadCode(() => import('@/views/EventView.vue')),
    meta: { step: 'event' },
  },
  {
    path: '/mekan',
    component: () => loadCode(() => import('@/views/VenueView.vue')),
    meta: { step: 'venue', title: 'Venue' },
  },
  {
    path: '/ozet',
    component: () => loadCode(() => import('@/views/SummaryView.vue')),
    meta: { step: 'sum', title: 'Summary', needsSelection: true },
  },
  {
    path: '/onay',
    component: () => loadCode(() => import('@/views/ConfirmationView.vue')),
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

export function createAppRouter(history: RouterHistory) {
  const router = createRouter({
    history,
    routes,
    // Back to the event page returns to the same point of the story.
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  })

  // The store brings the engine with it, so it is imported only when a route needs it.
  router.beforeEach(async (to) => {
    if (!to.meta.needsSelection) return true
    const { useFlowStore } = await loadCode(() => import('@/stores/flow'))
    return useFlowStore().selection ? true : '/mekan'
  })

  router.afterEach((to, _from, failure) => {
    if (failure) return
    onLoaded(to.path)
    missing.value = null
    document.title = to.meta.title ? `${to.meta.title} · ${PRODUCT}` : SITE_TITLE
  })

  // The code of a screen, or what it imports, did not load.
  router.onError((_error, to) => onMissing(to.path, router.resolve(to).href))

  addCrossFade(router)
  return router
}

export default createAppRouter(createWebHistory(import.meta.env.BASE_URL))
