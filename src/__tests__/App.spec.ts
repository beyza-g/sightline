import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'

import App from '../App.vue'
import { RIBBON } from '../brand'
import { createAppRouter } from '../router'

beforeEach(() => {
  for (const name of ['ResizeObserver', 'IntersectionObserver']) {
    vi.stubGlobal(
      name,
      class {
        observe() {}
        disconnect() {}
      },
    )
  }
})
afterEach(() => vi.unstubAllGlobals())

describe('App', () => {
  it.each(['/', '/mekan'])('shows the ribbon on %s', async (path) => {
    const router = createAppRouter(createMemoryHistory())
    await router.push(path)
    const wrapper = mount(App, { global: { plugins: [createPinia(), router] } })
    await flushPromises()
    expect(wrapper.text()).toContain(RIBBON)
    expect(wrapper.find('h1').exists()).toBe(true)
  })
})
