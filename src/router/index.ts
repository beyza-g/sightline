import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: import.meta.env.DEV
    ? [
        { path: '/dev/view', component: () => import('@/dev/DevView.vue') },
        { path: '/dev/map', component: () => import('@/dev/DevMap.vue') },
      ]
    : [],
})

export default router
