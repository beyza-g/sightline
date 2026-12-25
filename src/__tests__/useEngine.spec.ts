import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

describe('useEngine', () => {
  it('asks for the pictures only after the next paint', async () => {
    const requested: string[] = []
    let paint: FrameRequestCallback = () => {}
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      paint = callback
      return 1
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
    const { useEngine } = await import('../composables/useEngine')
    vi.useFakeTimers()
    useEngine()
    expect(requested).toHaveLength(0)
    paint(0)
    expect(requested).toHaveLength(0)
    vi.runAllTimers()
    expect(requested).toHaveLength(6)
    vi.useRealTimers()
  })
})
