// The seat view over a backdrop: when it takes over, and the way back to 2D.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Backdrop } from '../render/backdrop'
import type { ViewRenderer } from '../render/view'
import type { Images } from '../images'
import { createSeatView, type SeatViewOptions } from '../SeatView'

const frames = new Map<number, FrameRequestCallback>()
let nextId = 0
let clock = 0

const tick = (ms = 16) => {
  clock += ms
  const due = [...frames.values()]
  frames.clear()
  due.forEach((callback) => callback(clock))
}

beforeEach(() => {
  frames.clear()
  clock = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback)
    return nextId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const HERE = { x: 0, y: 20, eye: 2 }
const THERE = { x: 4, y: 20, eye: 2 }

function setUp(options: SeatViewOptions = {}) {
  const renderView = vi.fn<ViewRenderer['renderView']>()
  const renderOverlay = vi.fn<ViewRenderer['renderOverlay']>()
  const images = { isReady: () => true, whenReady: () => {} } as unknown as Images
  const describeView = () => ({ blockedBy: null }) as never
  const SeatView = createSeatView(images, describeView, { renderView, renderOverlay })
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 800 }, clientHeight: { value: 560 } })
  const view = new SeatView(canvas, options)
  const draw = vi.fn<Backdrop['draw']>()
  const backdrop: Backdrop = {
    canvas: document.createElement('canvas'),
    draw,
    onLost: () => {},
    dispose: () => {},
  }
  /** The opacity of the 2D picture over the backdrop in each overlay so far. */
  const opacities = () => renderOverlay.mock.calls.map(([, , , , , under]) => under?.opacity ?? 0)
  return { view, backdrop, draw, renderView, renderOverlay, opacities }
}

describe('a backdrop', () => {
  it('that is there first draws from the first picture on, without 2D or a fade', () => {
    const { view, backdrop, draw, renderView, opacities } = setUp()
    view.setBackdrop(backdrop)
    view.go(HERE)
    tick()
    expect(draw).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(HERE), 800, 560, 0)
    expect(renderView).not.toHaveBeenCalled()
    expect(opacities()).toEqual([0])
    expect(frames.size).toBe(0)
  })

  it('plays the LED wall for 5 s after an arrival, and holds its still picture', () => {
    const { view, backdrop, draw } = setUp({ live: true })
    view.setBackdrop(backdrop)
    view.go(HERE)
    tick()
    tick(2000)
    expect(draw.mock.lastCall![3]).toBeGreaterThan(0)
    tick(3000)
    expect(draw.mock.lastCall![3]).toBe(0)
    expect(frames.size).toBe(0)
  })

  it('that comes at rest fades in for 200 ms and then leaves no frame running', () => {
    const { view, backdrop, draw, opacities } = setUp()
    view.go(HERE)
    tick()
    view.setBackdrop(backdrop)
    for (let i = 0; i < 4; i++) tick(50)
    expect(opacities()).toEqual([0.75, 0.5, 0.25, 0])
    expect(frames.size).toBe(0)
    expect(draw).toHaveBeenCalledTimes(1) // the camera stood still
  })

  it('that comes during a move waits until the view rests', () => {
    const { view, backdrop, draw } = setUp()
    view.go(HERE)
    tick()
    view.go(THERE, 480)
    tick(100)
    view.setBackdrop(backdrop)
    tick(380) // arrived; the outline drawing still fades
    tick(400)
    expect(draw).not.toHaveBeenCalled()
    tick(440)
    tick()
    expect(draw).toHaveBeenCalledWith(expect.objectContaining(THERE), 800, 560, 0)
  })

  it('waits for the LED wall', () => {
    const { view, backdrop, draw } = setUp({ live: true })
    view.go(HERE)
    tick()
    view.setBackdrop(backdrop)
    tick(4900)
    expect(draw).not.toHaveBeenCalled()
    tick(200)
    tick()
    expect(draw).toHaveBeenCalled()
  })

  it('waits for a finger to let go', () => {
    const { view, backdrop, draw } = setUp()
    view.go(HERE)
    tick()
    view.between(THERE, 0.5)
    view.setBackdrop(backdrop)
    tick(500)
    expect(draw).not.toHaveBeenCalled()
    view.go(HERE)
    tick()
    expect(draw).toHaveBeenCalled()
  })

  it('stops fading when the camera moves on', () => {
    const { view, backdrop, opacities } = setUp()
    view.go(HERE)
    tick()
    view.setBackdrop(backdrop)
    tick(50)
    view.go(THERE, 480)
    tick(50)
    expect(opacities()).toEqual([0.75, 0])
  })

  it.each(['at rest', 'during the fade', 'during a move'])(
    'that is lost %s gives the picture back to 2D at once',
    (when) => {
      const { view, backdrop, draw, renderView } = setUp()
      if (when === 'during the fade') {
        view.go(HERE)
        tick()
        view.setBackdrop(backdrop)
        tick(50)
      } else {
        view.setBackdrop(backdrop)
        view.go(HERE)
        tick()
        if (when === 'during a move') {
          view.go(THERE, 480)
          tick(100)
        }
      }
      renderView.mockClear()
      draw.mockClear()
      view.setBackdrop(null)
      expect(renderView).toHaveBeenCalledTimes(1)
      for (let i = 0; i < 100 && frames.size; i++) tick()
      expect(frames.size).toBe(0)
      expect(draw).not.toHaveBeenCalled()
      const place = when === 'during a move' ? THERE : HERE
      expect(renderView.mock.lastCall![3]).toMatchObject(place)
    },
  )
})
