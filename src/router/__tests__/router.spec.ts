import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'

import { useEngine } from '@/composables/useEngine'
import { missing, page } from '@/missingCode'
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
    ['/', 'Sightline: see the stage before you buy the seat (concept)'],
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

it('opens a screen whose code does not load as a new page', async () => {
  sessionStorage.clear()
  const openPage = vi.spyOn(page, 'open').mockReturnValue()
  const router = createAppRouter(createMemoryHistory())
  router.addRoute({ path: '/gone', component: () => Promise.reject(new Error('gone')) })
  await router.push('/mekan')
  await expect(router.push('/gone?a=1')).rejects.toThrow('gone')
  expect(openPage).toHaveBeenCalledExactlyOnceWith('/gone?a=1')

  await expect(router.push('/gone?a=1')).rejects.toThrow('gone')
  expect(openPage).toHaveBeenCalledOnce()
  expect(missing.value).toBe('/gone?a=1')

  await router.push('/')
  expect(missing.value).toBeNull()
})
