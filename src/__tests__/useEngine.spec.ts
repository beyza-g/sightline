import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'

import { createImages } from '../engine/images'

let requested: string[] = []

beforeEach(() => {
  requested = []
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  })
  vi.stubGlobal(
    'Image',
    class {
      set src(url: string) {
        requested.push(url)
      }
    },
  )
  vi.resetModules()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const load = async () => (await import('../composables/useEngine')).useEngine

describe('useEngine', () => {
  it('asks for the pictures only after the next paint', async () => {
    const useEngine = await load()
    useEngine()
    expect(requested).toHaveLength(0)
    vi.advanceTimersToNextFrame()
    vi.runAllTimers()
    expect(requested).toHaveLength(6)
  })

  it.each(['before the paint', 'between the paint and the timer'])(
    'schedules nothing when the last consumer unmounts %s',
    async (when) => {
      const useEngine = await load()
      const first = effectScope()
      const second = effectScope()
      first.run(useEngine)
      second.run(useEngine)
      if (when !== 'before the paint') vi.advanceTimersToNextFrame()

      first.stop()
      expect(vi.getTimerCount()).toBe(1)
      second.stop()
      expect(vi.getTimerCount()).toBe(0)
      vi.runAllTimers()
      expect(requested).toHaveLength(0)
    },
  )

  it('schedules again for a consumer that comes later', async () => {
    const useEngine = await load()
    const scope = effectScope()
    scope.run(useEngine)
    scope.stop()
    useEngine()
    vi.runAllTimers()
    expect(requested).toHaveLength(6)
  })
})

describe('loadImages', () => {
  it('does nothing where there is no Image', () => {
    vi.stubGlobal('Image', undefined)
    const images = createImages()
    expect(() =>
      images.loadImages({ heads: '', near: '', stage: '', haze: '', desk: '', hill: '' }),
    ).not.toThrow()
    expect(images.isReady()).toBe(false)
  })
})
