import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'

import { useEngine } from '@/composables/useEngine'
import { useFlowStore } from '@/stores/flow'
import { createAppRouter } from '..'

beforeEach(() => setActivePinia(createPinia()))

const open = async (path: string) => {
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  return router.currentRoute.value
}

describe('router', () => {
  it.each(['/', '/mekan'])('opens %s without a selection', async (path) => {
    expect((await open(path)).path).toBe(path)
  })

  it.each(['/ozet', '/onay'])('redirects %s to /mekan without a selection', async (path) => {
    expect((await open(path)).path).toBe('/mekan')
  })

  it.each(['/ozet', '/onay'])('opens %s with a selection', async (path) => {
    useFlowStore().pick(useEngine().standingGroup(2, 0, 5))
    expect((await open(path)).path).toBe(path)
  })

  it('sends an unknown path to the event page', async () => {
    expect((await open('/yok/boyle')).path).toBe('/')
  })
})
