// "Çizim" is the only thing that shows the outline drawing: a move draws no lines by itself.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '..'
import { drawLines } from '../render/viewLines'

vi.mock('../render/viewLines', () => ({ drawLines: vi.fn<() => void>() }))

let frames: FrameRequestCallback[] = []
const run = (from: number, to: number) => {
  for (let now = from; now <= to; now += 40) frames.splice(0).forEach((callback) => callback(now))
}

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal(
    'Image',
    class {
      onerror: (() => void) | null = null
      set src(_url: string) {
        this.onerror!()
      }
    },
  )
  vi.spyOn(performance, 'now').mockReturnValue(0)
  // Every call goes nowhere.
  const gradient = { addColorStop: () => {} }
  const context = new Proxy(
    {},
    {
      get: (_, key) => {
        if (key === 'createImageData') {
          return (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
        }
        return () => gradient
      },
      set: () => true,
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('draws the lines only while "Çizim" is on', () => {
  const engine = createVenueEngine(geometryJson as unknown as VenueGeometry)
  engine.loadImages({ heads: '', near: '', stage: '', band: '', desk: '', hill: '' })
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 80 }, clientHeight: { value: 56 } })
  const view = new engine.SeatView(canvas)
  const place = engine.standingGroup(2, 0, 5)

  view.go(place)
  run(0, 0)
  view.go(engine.standingGroup(2, 1.4, 5), 480)
  run(0, 1000)
  view.between(place, 0.5)
  run(0, 0)
  expect(drawLines).not.toHaveBeenCalled()

  view.setShowLines(true)
  run(0, 0)
  expect(drawLines).toHaveBeenCalledTimes(1)
  view.setShowLines(false)
  run(0, 0)
  expect(drawLines).toHaveBeenCalledTimes(1)
})
