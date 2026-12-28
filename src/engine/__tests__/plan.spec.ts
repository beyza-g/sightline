// The mini map. How it looks is covered by the visual tests.
import { afterEach, expect, it, vi } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '..'

afterEach(() => vi.restoreAllMocks())

it('draws the cone and the dot, with no line inside the cone', () => {
  const stroke = vi.fn<() => void>()
  const setLineDash = vi.fn<() => void>()
  const context = new Proxy({ stroke, setLineDash } as Record<string, unknown>, {
    get: (own, key: string) => own[key] ?? (() => {}),
    set: () => true,
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 168 }, clientHeight: { value: 124 } })

  const engine = createVenueEngine(geometryJson as unknown as VenueGeometry)
  engine.drawPlan(canvas, engine.standingGroup(2, 0, 5))
  expect(stroke).toHaveBeenCalledTimes(2)
  expect(setLineDash).not.toHaveBeenCalled()
})
