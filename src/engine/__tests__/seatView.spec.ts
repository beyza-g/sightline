// SeatView's frame scheduling. Drawing itself is covered by the visual tests (jsdom has no canvas).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '..'

const geometry = geometryJson as unknown as VenueGeometry
const frames = new Map<number, FrameRequestCallback>()
let nextId = 0

/** Runs the frames that are waiting, as one display refresh would. */
const tick = (now: number) => {
  const due = [...frames.values()]
  frames.clear()
  due.forEach((callback) => callback(now))
}

beforeEach(() => {
  frames.clear()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback)
    return nextId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_url: string) {
        this.onerror!()
      }
    },
  )
  vi.spyOn(performance, 'now').mockReturnValue(0)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// Without a size the view skips the drawing, so no real context is needed.
const createView = () => {
  const engine = createVenueEngine(geometry)
  const view = new engine.SeatView(document.createElement('canvas'))
  const place = engine.standingGroup(2, 0, 5)
  const next = engine.standingGroup(2, 1.4, 5)
  return { engine, view, place, next }
}

const loadImages = (engine: ReturnType<typeof createVenueEngine>) => {
  // The screen feed needs a canvas; its drawing calls go nowhere here.
  const gradient = { addColorStop: () => {} }
  const context = new Proxy(
    {},
    {
      get: (_, key) => (key === 'createRadialGradient' ? () => gradient : () => {}),
      set: () => true,
    },
  )
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(context as never)
  engine.loadImages({ heads: '', near: '', stage: '', haze: '', desk: '', hill: '' })
}

describe('SeatView frames', () => {
  it('stops asking for frames when a move is over', () => {
    const { engine, view, place, next } = createView()
    loadImages(engine)
    view.go(place)
    tick(0)
    expect(frames.size).toBe(0)

    view.go(next, 480)
    for (let now = 0; now <= 480 + 860 && frames.size; now += 16) tick(now)
    tick(2000)
    expect(frames.size).toBe(0)
  })

  it.each([
    ['"Çizim" on', (view: ReturnType<typeof createView>['view']) => view.setShowLines(true)],
    ['"Çizim" off', (view: ReturnType<typeof createView>['view']) => view.setShowLines(false)],
    ['a resize', (view: ReturnType<typeof createView>['view']) => view.resize()],
    ['a redraw', (view: ReturnType<typeof createView>['view']) => view.redraw()],
  ])('finishes a move after %s in the middle of it', (_name, interrupt) => {
    const { engine, view, place, next } = createView()
    loadImages(engine)
    view.go(place)
    tick(0)
    view.go(next, 480)
    tick(200)
    interrupt(view)
    for (let now = 216; now <= 2000 && frames.size; now += 16) tick(now)
    expect(view['cam']).toMatchObject({ x: next.x, y: next.y, eye: next.eye })
    expect(frames.size).toBe(0)
  })

  it('has no frame scheduled after destroy() during a move', () => {
    const { engine, view, place, next } = createView()
    loadImages(engine)
    view.go(place)
    view.go(next, 480)
    tick(100)
    view.destroy()
    expect(frames.size).toBe(0)
  })

  it('schedules nothing when the images settle or a method is called after destroy()', () => {
    const { engine, view, place, next } = createView()
    view.destroy()
    loadImages(engine)
    view.go(place)
    view.go(next, 480)
    view.setShowLines(true)
    view.redraw()
    expect(frames.size).toBe(0)
  })
})
