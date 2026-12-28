import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

  it.each([
    ['/', 'Sightline'],
    ['/mekan', 'Venue · Sightline'],
    ['/ozet', 'Summary · Sightline'],
    ['/onay', 'Confirmation · Sightline'],
  ])('titles %s "%s"', async (path, title) => {
    useFlowStore().pick(useEngine().standingGroup(2, 0, 5))
    await open(path)
    expect(document.title).toBe(title)
  })

  it('sends an unknown path to the event page', async () => {
    expect((await open('/yok/boyle')).path).toBe('/')
  })
})

describe('a screen whose code does not load', () => {
  afterEach(() => vi.restoreAllMocks())

  const failing = (first: string) => {
    const load = vi.fn<(path: string) => void>()
    const router = createAppRouter(createMemoryHistory(), load)
    router.addRoute({ path: '/gone', component: () => Promise.reject(new Error('gone')) })
    return { load, router, start: () => router.push(first).catch(() => {}) }
  }

  it('is opened as a new page', async () => {
    const { load, router, start } = failing('/mekan')
    await start()
    await expect(router.push('/gone?a=1')).rejects.toThrow('gone')
    expect(load).toHaveBeenCalledExactlyOnceWith('/gone?a=1')
  })

  it('is not loaded again when it is the first one', async () => {
    const { load, start } = failing('/gone')
    await start()
    expect(load).not.toHaveBeenCalled()
  })

  it('leaves the page as it is without a connection', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { load, router, start } = failing('/mekan')
    await start()
    await expect(router.push('/gone')).rejects.toThrow('gone')
    expect(load).not.toHaveBeenCalled()
  })
})
