import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: import.meta.env.DEV
    ? [{ path: '/dev/view', component: () => import('@/dev/DevView.vue') }]
    : [],
})

export default router
