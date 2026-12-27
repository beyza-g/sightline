// MapView's hit tests (against the oracle), input and frame scheduling.
// jsdom has no canvas, so paths are kept as polygons; the drawing is covered by the visual tests (ADR-18).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MapCamera, MapHandlers, MapPoint, MapState, MapView, Section, VenueEngine } from '..'
import { createPair } from './oracle'

const WIDTH = 1440
const HEIGHT = 900

const frames = new Map<number, FrameRequestCallback>()
const resizeCallbacks: (() => void)[] = []
let nextId = 0
let now = 0

/** Runs the frames that are waiting, as one display refresh would. */
const tick = (ms = 16) => {
  now += ms
  const due = [...frames.values()]
  frames.clear()
  due.forEach((callback) => callback(now))
}
const finishGlide = () => {
  for (let i = 0; i < 100 && frames.size; i++) tick()
}

class PolygonPath {
  points: MapPoint[] = []
  moveTo(x: number, y: number) {
    this.points.push([x, y])
  }
  lineTo(x: number, y: number) {
    this.points.push([x, y])
  }
  closePath() {}
  contains(x: number, y: number) {
    let inside = false
    this.points.forEach(([ax, ay], i) => {
      const [bx, by] = this.points.at(i - 1)!
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    })
    return inside
  }
}

const gradient = { addColorStop: () => {} }
const methods: Record<string, unknown> = {
  createRadialGradient: () => gradient,
  createLinearGradient: () => gradient,
  createImageData: (width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4),
  }),
  measureText: (text: string) => ({ width: text.length * 4.5 }), // as Archivo at 9 px
  isPointInPath: (path: PolygonPath, x: number, y: number) => path.contains(x, y),
}
const context = new Proxy(
  {},
  { get: (_, key) => methods[key as string] ?? (() => {}), set: () => true },
)

beforeEach(() => {
  frames.clear()
  resizeCallbacks.length = 0
  now = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback)
    return nextId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal('Path2D', PolygonPath)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback)
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'Image',
    class {
      onerror: (() => void) | null = null
      set src(_url: string) {
        this.onerror!()
      }
    },
  )
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type Engine = Pick<VenueEngine, 'MapView' | 'loadImages'>

const NO_IMAGES = { heads: '', near: '', stage: '', band: '', desk: '', hill: '' }

function createMap(engine: Engine, width = WIDTH, height = HEIGHT) {
  engine.loadImages(NO_IMAGES)
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, {
    clientWidth: { value: width },
    clientHeight: { value: height },
    // Synthetic pointers cannot be captured; the e2e covers capture.
    setPointerCapture: { value: () => {} },
  })
  const handlers = {
    section: vi.fn<MapHandlers['section']>(),
    pick: vi.fn<MapHandlers['pick']>(),
    fail: vi.fn<MapHandlers['fail']>(),
  }
  // Intended difference: a click on a sold-out section enters it, where the oracle only reports it.
  const soldOut = (section: Section) => handlers.section(section.id)
  return {
    canvas,
    handlers,
    map: new engine.MapView(canvas, { ...handlers, soldOut } as MapHandlers),
  }
}

/** The handler calls, without links into the venue graph. */
const plainCalls = ({ handlers }: ReturnType<typeof createMap>) => ({
  section: handlers.section.mock.calls,
  pick: handlers.pick.mock.calls.map(([group]) => [group.key, group.x, group.y]),
  fail: handlers.fail.mock.calls.map(([seat, group, sold]) => [seat.id, group?.key, sold]),
})

type Box = [x0: number, y0: number, x1: number, y1: number]

const boxAround = (points: MapPoint[]): Box => {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** Where the prototype keeps what it can hit. */
interface OracleHits {
  map: { pitPath: PolygonPath; labelBoxes?: [string, number, number, number, number][] }
  sections: {
    floorPath: PolygonPath
    wallPath: PolygonPath
    rows: { seats: { screenX: number; screenY: number }[] }[]
  }[]
}

/**
 * Is a point near anything that either engine can hit? Both count, so that a shape that is wrong or
 * missing in the port is still sampled densely. A click reaches this far from a seat.
 */
function nearShapes(oracle: Engine, a: MapView, b: MapView) {
  const prototype: OracleHits = {
    map: a as unknown as OracleHits['map'],
    sections: (oracle as unknown as { geometry: OracleHits }).geometry.sections,
  }
  const hits = b['hits']!
  const boxes: Box[] = [
    ...prototype.sections.flatMap((section) => [
      boxAround(section.floorPath.points),
      boxAround(section.wallPath.points),
      boxAround(
        section.rows.flatMap((row) => row.seats.map((q): MapPoint => [q.screenX, q.screenY])),
      ),
    ]),
    boxAround(prototype.map.pitPath.points),
    ...(prototype.map.labelBoxes ?? []).map(([, x, y, w, h]): Box => [x, y, x + w, y + h]),
    ...[...hits.floors.values(), ...hits.walls.values(), hits.pit].map((path) =>
      boxAround((path as unknown as PolygonPath).points),
    ),
    ...[...hits.seats.values()].map(([x, y]): Box => [x, y, x, y]),
    ...hits.labels.map((l): Box => [l.x, l.y, l.x + l.width, l.y + l.height]),
  ]
  const reach = Math.max(13, b['cam']!.scale * 0.7)
  return ([x, y]: MapPoint) =>
    boxes.some(
      ([x0, y0, x1, y1]) =>
        x >= x0 - reach && x <= x1 + reach && y >= y0 - reach && y <= y1 + reach,
    )
}

// Each case asks both engines about thousands of points, and every miss searches all 2,012 seats.
// The slowest took 5.4 s on a CI runner, over Vitest's 5 s. Only this suite gets more time.
describe('hit tests match the oracle', { timeout: 20_000 }, () => {
  const inset = { left: 0, right: 420, top: 0, bottom: 0 }
  const cases: [name: string, size: [number, number], state: MapState][] = [
    ['overview', [WIDTH, HEIGHT], {}],
    ['section D', [WIDTH, HEIGHT], { sectionId: 'D', groupSize: 3 }],
    ['section F with a panel', [WIDTH, HEIGHT], { sectionId: 'F', groupSize: 8, insets: inset }],
    ['section L', [WIDTH, HEIGHT], { sectionId: 'L', groupSize: 1 }],
    ['section D, mobile', [390, 844], { sectionId: 'D', groupSize: 2 }],
    ['standing area', [WIDTH, HEIGHT], { sectionId: 'P', groupSize: 4 }],
  ]

  it.each(cases)('%s', (_name, [width, height], state) => {
    const { oracle, port } = createPair()
    const a = createMap(oracle, width, height)
    const b = createMap(port, width, height)
    for (const { map } of [a, b]) {
      map.set({ ...state, duration: 0 })
      tick()
    }

    const picks = ({ map }: { map: MapView }, point: MapPoint) => {
      const section = map.sectionAt(point)
      return [
        section === 'P' ? 'P' : (section?.id ?? null),
        map.seatAt(point)?.id ?? null,
        ...map.pitPointAt(point),
      ]
    }
    // Intended difference: labels with a restricted price are larger, and open their section there.
    const larger = b.map['hits']!.labels.filter(
      ({ id }) => port.sectionsById[id] && port.restrictedFrom(port.sectionsById[id]),
    )
    const found = new Set<unknown>()
    const mismatches: unknown[] = []
    // Empty ground, where both find nothing, is sampled at every third point each way.
    const isNear = nearShapes(oracle, a.map, b.map)
    for (let x = 3, column = 0; x < width; x += 13, column++) {
      for (let y = 3, row = 0; y < height; y += 11, row++) {
        if ((column % 3 || row % 3) && !isNear([x, y])) continue
        const label = larger.find(
          (l) => x >= l.x && x <= l.x + l.width && y >= l.y && y <= l.y + l.height,
        )
        if (label) {
          // The first of two overlapping labels wins, as in sectionAt().
          if (picks(b, [x, y])[0] !== label.id) mismatches.push({ x, y, label: label.id })
          continue
        }
        const expected = picks(a, [x, y])
        const actual = picks(b, [x, y])
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          mismatches.push({ x, y, expected, actual })
        }
        found.add(actual[0])
        a.map.click([x, y])
        b.map.click([x, y])
      }
    }
    expect(mismatches).toEqual([])
    expect(plainCalls(b)).toEqual(plainCalls(a))
    expect(found.size).toBeGreaterThan(1)
    a.map.destroy()
    b.map.destroy()
  })
})

const open = (state: MapState = {}) => {
  const { port } = createPair()
  const created = createMap(port)
  created.map.set({ ...state, duration: 0 })
  tick()
  const { canvas, map } = created
  const pointer = (type: string, [x, y]: MapPoint, init: PointerEventInit = {}) =>
    canvas.dispatchEvent(
      new PointerEvent(type, {
        clientX: x,
        clientY: y,
        pointerId: 1,
        pointerType: 'mouse',
        ...init,
      }),
    )
  const wheel = (deltaY: number, init: WheelEventInit = {}) =>
    canvas.dispatchEvent(
      new WheelEvent('wheel', { deltaY, clientX: 720, clientY: 450, cancelable: true, ...init }),
    )
  const pointOfSeat = (id: string): MapPoint => {
    const seat = port.allSeats.find((s) => s.id === id)!
    const [x, y] = map.projection()(seat.x, seat.y, seat.z + 0.1)
    return [x, y]
  }
  return { ...created, engine: port, pointer, wheel, pointOfSeat }
}

/** Without the rounding error of the log-curve zoom. */
const rounded = (camera: Readonly<MapCamera>) => ({
  ...camera,
  scale: Number(camera.scale.toFixed(6)),
})

describe('pointer input', () => {
  it('clicks a seat, but not with the right button or after a drag', () => {
    const { handlers, map, pointer, pointOfSeat } = open({ sectionId: 'D', groupSize: 3 })
    const point = pointOfSeat('D7-4')
    pointer('pointerdown', point, { button: 2 })
    pointer('pointerup', point, { button: 2 })
    expect(handlers.pick).not.toHaveBeenCalled()

    pointer('pointerdown', point)
    pointer('pointerup', point)
    expect(handlers.pick.mock.calls.map(([g]) => g.key)).toEqual(['D7-3x3'])

    const before = map.camera!
    pointer('pointerdown', point)
    pointer('pointermove', [point[0] + 40, point[1]])
    pointer('pointerup', [point[0] + 40, point[1]])
    expect(map.camera!.x).toBeCloseTo(before.x - 40 / before.scale)
    expect(handlers.pick).toHaveBeenCalledOnce()
  })

  it('does not drag within 5 px', () => {
    const { handlers, map, pointer, pointOfSeat } = open({ sectionId: 'D' })
    const before = map.camera
    const [x, y] = pointOfSeat('D7-4')
    pointer('pointerdown', [x, y], { pointerType: 'touch' })
    pointer('pointermove', [x + 4, y], { pointerType: 'touch' })
    pointer('pointerup', [x + 4, y], { pointerType: 'touch' })
    expect(map.camera).toBe(before)
    expect(handlers.pick).toHaveBeenCalledOnce()
  })

  it('does not open a section after a swipe on the overview', () => {
    const { handlers, pointer, pointOfSeat } = open()
    const [x, y] = pointOfSeat('D7-4')
    pointer('pointerdown', [x - 60, y], { pointerType: 'touch' })
    pointer('pointermove', [x, y], { pointerType: 'touch' })
    pointer('pointerup', [x, y], { pointerType: 'touch' })
    expect(handlers.section).not.toHaveBeenCalled()
  })

  const touch = (pointerId: number) => ({ pointerId, pointerType: 'touch' })

  it('pinch zooms around the fingers, and lifting them is not a click', () => {
    const { handlers, map, pointer } = open({ sectionId: 'D' })
    const before = map.camera!
    pointer('pointerdown', [800, 450], touch(1))
    pointer('pointerdown', [900, 450], touch(2))
    pointer('pointermove', [790, 450], touch(1))
    pointer('pointermove', [910, 450], touch(2))
    expect(map.camera!.scale).toBeCloseTo(before.scale * 1.2)
    // The floor point between the fingers stays there.
    const at = (c: typeof before) => c.x + (850 - WIDTH / 2) / c.scale
    expect(at(map.camera!)).toBeCloseTo(at(before))

    pointer('pointerup', [790, 450], touch(1))
    const dragged = map.camera!
    pointer('pointermove', [920, 450], touch(2))
    expect(map.camera!.x).toBeCloseTo(dragged.x - 10 / dragged.scale)
    pointer('pointerup', [920, 450], touch(2))
    expect(handlers.pick).not.toHaveBeenCalled()
    expect(handlers.section).not.toHaveBeenCalled()
  })

  it('pinch opens a section once, and closes it once', () => {
    const { handlers, map, pointer, pointOfSeat } = open()
    const [x, y] = pointOfSeat('D7-4')
    pointer('pointerdown', [x - 50, y], touch(1))
    pointer('pointerdown', [x + 50, y], touch(2))
    for (const spread of [60, 80, 120]) pointer('pointermove', [x + spread, y], touch(2))
    expect(handlers.section.mock.calls).toEqual([['D']])
    pointer('pointerup', [x - 50, y], touch(1))
    pointer('pointerup', [x + 120, y], touch(2))

    map.set({ sectionId: 'D', duration: 0 })
    handlers.section.mockClear()
    pointer('pointerdown', [500, 450], touch(1))
    pointer('pointerdown', [900, 450], touch(2))
    for (const to of [600, 540, 520, 510]) pointer('pointermove', [to, 450], touch(2))
    expect(handlers.section.mock.calls).toEqual([[null]])
  })

  it('leaving the canvas during a glide does not stop it', () => {
    const { map, pointer, pointOfSeat } = open()
    map.set({ sectionId: 'D' })
    tick(200)
    pointer('pointermove', pointOfSeat('F11-4'))
    pointer('pointerleave', [0, 0])
    finishGlide()
    expect(rounded(map.camera!)).toEqual(rounded(map.target()))
  })
})

describe('wheel input', () => {
  it('zooms inside a section, at most 74 px per metre', () => {
    const { map, wheel } = open({ sectionId: 'D' })
    const { scale } = map.camera!
    wheel(-100)
    expect(map.camera!.scale).toBeCloseTo(scale * Math.exp(0.16))
    for (let i = 0; i < 30; i++) wheel(-100)
    expect(map.camera!.scale).toBe(74)
  })

  it('leaves the glide alone while a trackpad gesture runs out', () => {
    const { canvas, handlers, map } = open()
    handlers.section.mockImplementation((sectionId) => map.set({ sectionId }))
    const [clientX, clientY] = [720, 700]
    const scroll = (deltaY: number) =>
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY, clientX, clientY, cancelable: true }))
    for (let i = 0; i < 60; i++) {
      scroll(-20)
      tick()
    }
    expect(handlers.section).toHaveBeenCalledOnce()
    expect(rounded(map.camera!)).toEqual(rounded(map.target()))

    // A new gesture zooms again.
    tick(300)
    scroll(-20)
    expect(map.camera!.scale).toBeGreaterThan(map.target().scale)
  })

  it('goes back to the overview when zooming out near it', () => {
    const { handlers, wheel } = open({ sectionId: 'D' })
    for (let i = 0; i < 40; i++) wheel(100)
    expect(handlers.section.mock.calls).toEqual([[null]])
  })
})

describe("Safari's trackpad pinch", () => {
  const gesture = (canvas: HTMLCanvasElement, type: string, scale: number, [x, y]: MapPoint) => {
    const event = Object.assign(
      new MouseEvent(type, { clientX: x, clientY: y, cancelable: true }),
      {
        scale,
      },
    )
    canvas.dispatchEvent(event)
    return event
  }

  it('zooms around the pointer and keeps the page from zooming', () => {
    const { canvas, map } = open({ sectionId: 'D' })
    const before = map.camera!
    const at = (c: typeof before) => c.x + (850 - WIDTH / 2) / c.scale
    const events = [
      gesture(canvas, 'gesturestart', 1, [850, 450]),
      gesture(canvas, 'gesturechange', 1.1, [850, 450]),
      gesture(canvas, 'gesturechange', 1.2, [850, 450]),
      gesture(canvas, 'gestureend', 1.2, [850, 450]),
    ]
    expect(map.camera!.scale).toBeCloseTo(before.scale * 1.2)
    expect(at(map.camera!)).toBeCloseTo(at(before))
    expect(events.every((e) => e.defaultPrevented)).toBe(true)
  })

  it('opens a section once per gesture', () => {
    const { canvas, handlers, pointOfSeat } = open()
    const point = pointOfSeat('D7-4')
    gesture(canvas, 'gesturestart', 1, point)
    for (const scale of [1.1, 1.3, 1.6]) gesture(canvas, 'gesturechange', scale, point)
    expect(handlers.section.mock.calls).toEqual([['D']])
  })

  it('is left to the pointers while fingers are on the screen, as on iOS', () => {
    const { canvas, map, pointer } = open({ sectionId: 'D' })
    const { scale } = map.camera!
    pointer('pointerdown', [800, 450], { pointerId: 1, pointerType: 'touch' })
    pointer('pointerdown', [900, 450], { pointerId: 2, pointerType: 'touch' })
    gesture(canvas, 'gesturestart', 1, [850, 450])
    gesture(canvas, 'gesturechange', 2, [850, 450])
    expect(map.camera!.scale).toBe(scale)
  })
})

describe('sold-out section B', () => {
  it('is entered by click, wheel and pinch alike', () => {
    const { canvas, handlers, pointer, pointOfSeat } = open()
    const [x, y] = pointOfSeat('B5-8')
    pointer('pointerdown', [x, y])
    pointer('pointerup', [x, y])
    canvas.dispatchEvent(
      new WheelEvent('wheel', { deltaY: -100, clientX: x, clientY: y, cancelable: true }),
    )
    const touch = (pointerId: number) => ({ pointerId, pointerType: 'touch' })
    pointer('pointerdown', [x - 30, y], touch(1))
    pointer('pointerdown', [x + 30, y], touch(2))
    pointer('pointermove', [x + 90, y], touch(2))
    expect(handlers.section.mock.calls).toEqual([['B'], ['B'], ['B']])
  })

  it('never lets a seat be picked', () => {
    const { engine, handlers, map } = open({ sectionId: 'B', groupSize: 1 })
    for (const seat of engine.sectionsById.B!.rows.flatMap((row) => row.seats)) {
      const [x, y] = map.projection()(seat.x, seat.y, seat.z + 0.1)
      map.click([x, y])
    }
    expect(handlers.pick).not.toHaveBeenCalled()
    expect(handlers.fail).toHaveBeenCalled()
  })
})

describe('labels', () => {
  const texts = (width: number, height: number) => {
    const { port } = createPair()
    const { map } = createMap(port, width, height)
    const fillText = vi.fn<(text: string) => void>()
    methods.fillText = fillText
    map.set({ duration: 0 })
    tick()
    delete methods.fillText
    return { engine: port, drawn: fillText.mock.calls.map(([text]) => text) }
  }
  const RESTRICTED = ['A', 'C', 'D', 'E', 'F', 'K', 'L', 'R']

  it('add the restricted price only where such seats are on sale', () => {
    const { engine, drawn } = texts(WIDTH, HEIGHT)
    const withPrice = engine.geometry.sections.filter((s) => engine.restrictedFrom(s))
    expect(withPrice.map((s) => s.id)).toEqual(RESTRICTED)
    // The line follows the name and the price of its section.
    const names = drawn.flatMap((text, i) => (text.startsWith('Kısıtlı') ? [drawn[i - 2]] : []))
    expect(names).toEqual(['A', 'C', 'D', 'E', 'F', 'K', 'Sol Yan', 'Sağ Yan'])
    expect(drawn[drawn.indexOf('F') + 2]).toBe("Kısıtlı 1.150 ₺'den")
  })

  it('put ◐ before it on mobile, without the ₺', () => {
    const { drawn } = texts(390, 844)
    const f = drawn.indexOf('F')
    expect(drawn.slice(f, f + 3)).toEqual(['F', '1.450 ₺', '1.150'])
  })
})

// Not against the oracle: v1.2 has a camera and label places of its own there (ADR-19).
describe('on a phone', () => {
  const SIZES = [
    [390, 812, 'at 390×844'],
    [320, 536, 'at 320×568'],
  ] as const // without the ribbon
  const OVERVIEW = { left: 6, right: 6, top: 64, bottom: 148 }
  const STANDING = { ...OVERVIEW, bottom: 128 }

  /** Text about as wide as Archivo's, which the mock above does not need. */
  const measured = (width: number, height: number, state: MapState) => {
    let font = 10
    const set = vi.fn<(key: string | symbol, value: unknown) => void>((key, value) => {
      if (key === 'font') font = Number(/([\d.]+)px/.exec(String(value))![1])
    })
    const old = methods.measureText
    const fillText = vi.fn<(text: string) => void>()
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(
      new Proxy(context, { set: (_, key, value) => (set(key, value), true) }) as never,
    )
    methods.measureText = (text: string) => ({ width: text.length * font * 0.6 })
    methods.fillText = fillText
    const { port } = createPair()
    const { map } = createMap(port, width, height)
    map.set({ ...state, duration: 0 })
    tick()
    methods.measureText = old
    delete methods.fillText
    return { engine: port, map, drawn: fillText.mock.calls.map(([text]) => text) }
  }

  it.each(SIZES)('%i×%i: the labels stay on the screen and apart', (width, height) => {
    const { engine, map } = measured(width, height, { insets: OVERVIEW })
    const { labels } = map['hits']!
    expect(labels).toHaveLength(engine.geometry.sections.length + 1)
    for (const l of labels) {
      expect(l.x).toBeGreaterThanOrEqual(0)
      expect(l.x + l.width).toBeLessThanOrEqual(width)
      expect(l.y).toBeGreaterThanOrEqual(OVERVIEW.top)
      expect(l.y + l.height).toBeLessThanOrEqual(height - OVERVIEW.bottom)
    }
    const overlaps = labels.flatMap((a, i) =>
      labels
        .slice(i + 1)
        .filter(
          (b) =>
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height,
        )
        .map((b) => a.id + b.id),
    )
    expect(overlaps).toEqual([])
  })

  it.each(SIZES)('%i×%i: every price is on the overview', (width, height) => {
    const { engine, drawn } = measured(width, height, { insets: OVERVIEW })
    const { sections, pit } = engine.geometry
    const plain = (price: number) => engine.formatPrice(price).replace(' ₺', '')
    const prices = sections.flatMap((s) => {
      const restricted = engine.restrictedFrom(s)
      return [
        s.soldOut ? 'Tükendi' : engine.formatPrice(s.price),
        ...(restricted ? [plain(restricted)] : []),
      ]
    })
    expect(drawn.filter((text) => /\d{3}|Tükendi/.test(text))).toEqual([
      ...prices,
      engine.formatPrice(pit.price),
    ])
  })

  it.each(SIZES)('%i×%i: a tap on a label or a seat finds its section', (width, height) => {
    const { map } = measured(width, height, { insets: OVERVIEW })
    const { labels, seats } = map['hits']!
    const idAt = (point: MapPoint) => {
      const section = map.sectionAt(point)
      return section === 'P' ? 'P' : section?.id
    }
    for (const l of labels) expect(idAt([l.x + l.width / 2, l.y + l.height / 2])).toBe(l.id)
    const isUnderLabel = ([x, y]: MapPoint) =>
      labels.some((l) => x >= l.x && x <= l.x + l.width && y >= l.y && y <= l.y + l.height)
    const wrong = [...seats].filter(([seat, [x, y]]) => {
      return x > 0 && x < width && !isUnderLabel([x, y]) && idAt([x, y]) !== seat.sectionRef.id
    })
    expect(wrong.map(([seat]) => seat.id)).toEqual([])
  })

  it.each(SIZES)('%i×%i: no label is left in the open standing area', (width, height) => {
    const { map, drawn } = measured(width, height, { sectionId: 'P', insets: STANDING })
    expect(map['hits']!.labels).toEqual([])
    expect(drawn.filter((text) => text.includes('₺'))).toEqual([])
  })
})

describe('previewSeat', () => {
  it('pans a seat outside the free part into view, also after a glide', () => {
    const { engine, map } = open({ sectionId: 'D' })
    const row = engine.sectionsById.D!.rows[6]!.seats
    const selection = engine.fitGroup(row[3]!, 3)
    const insets = { left: 0, right: 1050, top: 64, bottom: 90 }
    const xOf = (seat: (typeof row)[number]) => map.projection()(seat.x, seat.y, seat.z)[0]
    map.set({ selection, insets, duration: 0 })
    tick()
    const last = row.at(-1)!
    expect(xOf(last)).toBeGreaterThan(390)
    map.previewSeat(last)
    expect(xOf(last)).toBeLessThan(390)

    map.set({ selection: null, duration: 0 })
    map.set({ selection })
    tick(200)
    finishGlide()
    expect(xOf(last)).toBeLessThan(390)
    expect(frames.size).toBe(0)
  })
})

describe('MapView frames', () => {
  it('asks for no frames once a glide is over or a hover is drawn', () => {
    const { map, pointer, pointOfSeat } = open()
    expect(frames.size).toBe(0)
    map.set({ sectionId: 'D' })
    finishGlide()
    expect(frames.size).toBe(0)
    pointer('pointermove', pointOfSeat('D7-4'))
    expect(frames.size).toBe(1)
    tick()
    pointer('pointermove', pointOfSeat('D7-4'))
    expect(frames.size).toBe(0)
  })

  it('ends at the new target when the canvas is resized during a glide', () => {
    const { map } = open()
    map.set({ sectionId: 'D' })
    tick(200)
    resizeCallbacks.forEach((callback) => callback())
    expect(map.camera).toEqual(map.target())
    expect(frames.size).toBe(0)
  })

  it('schedules nothing after destroy(), whatever happens next', () => {
    const { canvas, handlers, map, pointer, wheel, pointOfSeat } = open({ sectionId: 'D' })
    const point = pointOfSeat('D7-4')
    map.set({ sectionId: null })
    tick(100)
    expect(frames.size).toBe(1)
    map.destroy()
    expect(frames.size).toBe(0)

    map.set({ sectionId: 'F' })
    map.redraw()
    pointer('pointermove', point)
    pointer('pointerdown', point)
    pointer('pointerup', point)
    wheel(-100)
    canvas.dispatchEvent(new PointerEvent('pointerleave'))
    expect(frames.size).toBe(0)
    expect(handlers.pick).not.toHaveBeenCalled()
  })

  it('schedules nothing when the images settle after destroy()', () => {
    const { port } = createPair()
    const map = new port.MapView(document.createElement('canvas'), {
      section: () => {},
      pick: () => {},
      fail: () => {},
    })
    map.destroy()
    port.loadImages(NO_IMAGES)
    expect(frames.size).toBe(0)
  })
})

describe('motion (ADR-17)', () => {
  const PANEL = { left: 0, right: 420, top: 0, bottom: 0 }

  /** How long the camera glides after a change, to the nearest 10 ms. */
  const glideTime = (change: () => void) => {
    change()
    let time = 0
    while (frames.size && time < 2000) {
      tick(10)
      time += 10
    }
    return time
  }

  it('flies into a section in 850 ms and back in 650 ms', () => {
    const { map } = open()
    expect(glideTime(() => map.set({ sectionId: 'D' }))).toBe(850)
    expect(glideTime(() => map.set({ sectionId: null }))).toBe(650)
  })

  it('settles on a chosen group in 450 ms, also when its panel opens', () => {
    const { engine, map } = open({ sectionId: 'D' })
    const seat = engine.allSeats.find((s) => s.id === 'D7-4')!
    const group = engine.fitGroup(seat, 3)!
    expect(glideTime(() => map.set({ selection: group }))).toBe(450)
    expect(glideTime(() => map.set({ insets: PANEL }))).toBe(450)
  })

  it('adds no settle to the fly-in that brings a group with it', () => {
    const { engine, map } = open()
    const group = engine.recommend(3)[0]!.group
    const time = glideTime(() => {
      map.set({ sectionId: group.section.id, selection: group })
      map.set({ insets: PANEL })
    })
    expect(time).toBe(850)
  })
})
