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
    [1181, false, false, true],
    [1180, false, true, true],
    [880, false, true, true],
    [879, false, true, false],
    [761, false, true, false],
    [760, true, true, false],
  ])('at %i px: mobile %s, narrow %s, beside %s', (width, isMobile, isNarrow, suggestsBeside) => {
    const ui = useUiStore()
    ui.observe(document.createElement('div'))
    resize(width)
    expect(ui).toMatchObject({ isMobile, isNarrow, suggestsBeside })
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
