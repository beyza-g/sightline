// SeatView's frame scheduling. Drawing itself is covered by the visual tests (jsdom has no canvas).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '..'
import { ledProgress } from '../SeatView'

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
  engine.loadImages({ heads: '', near: '', stage: '', band: '', desk: '', hill: '' })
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

  it('keeps going when a new place comes in the middle of a move', () => {
    const { engine, view, place, next } = createView()
    const third = engine.standingGroup(2, 2.8, 5)
    loadImages(engine)
    view.go(place)
    tick(0)
    view.go(next, 480)
    tick(240)
    const halfway = view['cam']!.x
    view.go(third, 480)
    tick(48) // the clock stands at 0: this is 48 ms into the second move
    // A tenth of the time: an ease from a standstill would have covered 0.4 % of the way.
    expect((view['cam']!.x - halfway) / (third.x - halfway)).toBeGreaterThan(0.1)
    for (let now = 64; now <= 2000 && frames.size; now += 16) tick(now)
    expect(view['cam']).toMatchObject({ x: third.x, y: third.y })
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

describe('the first flight', () => {
  const seatOf = ({ x, y, eye }: { x: number; y: number; eye: number }) => ({ x, y, eye })

  it('starts far away, lands within 1.2 s, and leaves no frames', () => {
    const { engine, view, place } = createView()
    loadImages(engine)
    view.fly(place, 'desktop')
    tick(0) // the first picture; the clock stands at 0
    expect(view['cam']!.eye).toBeGreaterThan(15)
    tick(600)
    expect(view['cam']!.eye).toBeGreaterThan(place.eye + 1)
    tick(1184)
    expect(view['cam']).toMatchObject(seatOf(place))
    tick(1200)
    expect(frames.size).toBe(0)
  })

  it('waits for the pictures, and is over when it is skipped before them', () => {
    const { engine, view, place } = createView()
    view.fly(place, 'desktop')
    expect(frames.size).toBe(0)
    view.skip()
    loadImages(engine)
    tick(0)
    expect(view['cam']).toMatchObject(seatOf(place))
    expect(frames.size).toBe(0)
  })

  it('is at the seat at once when it is skipped, and only then', () => {
    const { engine, view, place } = createView()
    loadImages(engine)
    view.fly(place, 'desktop')
    tick(0)
    tick(300)
    view.skip()
    expect(view['cam']).toMatchObject(seatOf(place))
    tick(316)
    view.skip()
    expect(frames.size).toBe(0)
  })

  it('gives way to a new seat, which is reached from the first one', () => {
    const { engine, view, place, next } = createView()
    loadImages(engine)
    view.fly(place, 'desktop')
    tick(0)
    tick(300)
    view.go(next, 480)
    tick(0)
    expect(view['cam']).toMatchObject(seatOf(place))
    for (let now = 16; now <= 2000 && frames.size; now += 16) tick(now)
    expect(view['cam']).toMatchObject(seatOf(next))
  })

  it('does not fly with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { engine, view, place } = createView()
    loadImages(engine)
    view.fly(place, 'desktop')
    expect(view['cam']).toMatchObject(seatOf(place))
    tick(0)
    expect(frames.size).toBe(0)
  })
})

describe('a finger on the view', () => {
  it('holds the camera between two places, and goes on from there', () => {
    const { engine, view, place, next } = createView()
    loadImages(engine)
    view.go(place)
    tick(0)
    view.between(next, 0.5)
    view.between(next, 0.25)
    expect(view['cam']!.x).toBeCloseTo(0.35)
    expect(frames.size).toBe(1)
    tick(16)
    expect(frames.size).toBe(0) // a finger that rests needs no frames

    view.go(next, 240)
    tick(0)
    expect(view['cam']!.x).toBeCloseTo(0.35)
    tick(240)
    expect(view['cam']).toMatchObject({ x: next.x, y: next.y })
  })

  it('takes the camera where it is in the middle of a settle', () => {
    const { engine, view, place, next } = createView()
    const third = engine.standingGroup(2, 2.8, 5)
    loadImages(engine)
    view.go(place)
    tick(0)
    view.go(next, 240)
    tick(100)
    const { x } = view['cam']!
    view.between(third, 0)
    expect(view['cam']!.x).toBe(x)
    view.between(third, 0.5)
    expect(view['cam']!.x).toBeCloseTo((x + third.x) / 2)
    tick(116)
    expect(frames.size).toBe(0) // the settle is over
  })

  it('does not move the camera with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { view, place, next } = createView()
    view.go(place)
    view.between(next, 0.5)
    expect(view['cam']!.x).toBe(place.x)
    view.go(next, 240)
    expect(view['cam']!.x).toBe(next.x)
  })

  it('leans to the side that a step would go, in every section', () => {
    const { engine } = createView()
    const wrong: string[] = []
    for (const seat of engine.allSeats) {
      const group = engine.fitGroup(seat, 1)
      const next = group && engine.moveGroup(group, 'right')
      if (!next) continue
      const beside = engine.pointBeside(group, 'right')
      const [ax, ay] = [beside.x - group.x, beside.y - group.y]
      const along = ax * (next.x - group.x) + ay * (next.y - group.y)
      if (along <= 0 || Math.hypot(ax, ay) > 1) wrong.push(seat.id)
    }
    expect(wrong).toEqual([])
  })
})

describe('the live LED wall', () => {
  const createLive = () => {
    const engine = createVenueEngine(geometry)
    const view = new engine.SeatView(document.createElement('canvas'), { live: true })
    loadImages(engine)
    return { view, place: engine.standingGroup(2, 0, 5), next: engine.standingGroup(2, 1.4, 5) }
  }

  it('starts and ends on the still picture, and only slows down', () => {
    expect(ledProgress(0)).toBe(0)
    expect(ledProgress(1)).toBeCloseTo(1)
    const steps = Array.from(
      { length: 20 },
      (_, i) => ledProgress((i + 1) / 20) - ledProgress(i / 20),
    )
    expect(Math.min(...steps)).toBeGreaterThan(0)
    const gains = steps.slice(1).map((step, i) => step - steps[i]!)
    expect(Math.max(...gains)).toBeLessThan(1e-9)
  })

  it('plays for 5 s after an arrival, then holds without frames', () => {
    const { view, place } = createLive()
    view.go(place)
    tick(0)
    tick(2500)
    expect(view['phase']).toBeGreaterThan(0)
    tick(4990)
    expect(frames.size).toBe(1)
    tick(5000)
    expect(view['phase']).toBe(0)
    expect(frames.size).toBe(0)
  })

  it('goes on from where a move interrupted it', () => {
    const { view, place, next } = createLive()
    view.go(place)
    tick(2000)
    const phase = view['phase']
    view.go(next, 480)
    tick(480)
    tick(0) // the clock stands at 0, so this is the first frame after the arrival
    expect(view['phase']).toBeCloseTo(phase, 1)
  })

  it('draws nothing while it is held, and then plays the rest', () => {
    const { view, place } = createLive()
    const draw = vi.spyOn(view as unknown as { draw(): void }, 'draw')
    view.go(place)
    tick(1000)
    const phase = view['phase']
    view.hold(true)
    draw.mockClear()
    for (let now = 1016; now <= 4000; now += 16) tick(now)
    expect(draw).not.toHaveBeenCalled()
    view.hold(false)
    tick(4000)
    expect(view['phase']).toBeCloseTo(phase, 1)
    tick(7900)
    expect(frames.size).toBe(1)
    tick(8100)
    expect(frames.size).toBe(0)
  })

  it('stays still with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { view, place } = createLive()
    view.go(place)
    tick(1000)
    expect(view['phase']).toBe(0)
    expect(frames.size).toBe(0)
  })
})
