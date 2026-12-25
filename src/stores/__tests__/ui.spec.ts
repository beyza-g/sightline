import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useUiStore } from '../ui'

let resize: (width: number) => void
const disconnect = vi.fn<() => void>()

beforeEach(() => {
  setActivePinia(createPinia())
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        resize = (width) =>
          callback(
            [{ contentRect: { width } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          )
      }
      observe() {}
      disconnect = disconnect
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('useUiStore', () => {
  it.each([
    [1181, false, false],
    [1180, false, true],
    [761, false, true],
    [760, true, true],
  ])('at %i px: mobile %s, narrow %s', (width, isMobile, isNarrow) => {
    const ui = useUiStore()
    ui.observe(document.createElement('div'))
    resize(width)
    expect(ui).toMatchObject({ isMobile, isNarrow })
  })

  it('follows the motion setting and lets go of its listeners', () => {
    const query = {
      matches: true,
      addEventListener: vi.fn<() => void>(),
      removeEventListener: vi.fn<() => void>(),
    }
    vi.stubGlobal('matchMedia', () => query)
    const ui = useUiStore()
    const stop = ui.observe(document.createElement('div'))
    expect(ui.reducedMotion).toBe(true)
    stop()
    expect(query.removeEventListener).toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalled()
  })
})
