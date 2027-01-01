// MapView's hit tests (against the oracle), input and frame scheduling.
// jsdom has no canvas, so paths are kept as polygons; the drawing is covered by the visual tests (ADR-18).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MapCamera, MapHandlers, MapPoint, MapState, MapView, Section, VenueEngine } from '..'
import type { Projected } from '../render/map'
import { coneEnds } from '../render/plan'
import { CAPS, wordAt, wordSide } from '../render/stageWord'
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

  // The map of the desktop, under the header, and the box of OverviewCard in it.
  it.each([
    [1440, 802, [1081, 598], 80],
    [1280, 702, [921, 498], 80],
    [1180, 802, [876, 532], 180],
    [761, 802, [457, 532], 180],
  ] as const)('%i×%i: the overview card covers no price', (width, height, [left, top], bottom) => {
    const insets = { left: 0, right: 0, top: 64, bottom }
    const { engine, map } = measured(width, height, { insets })
    const { labels } = map['hits']!
    expect(labels).toHaveLength(engine.geometry.sections.length + 1)
    const covered = labels.filter((l) => l.x + l.width > left && l.y + l.height > top)
    expect(covered.map((l) => l.id)).toEqual([])
  })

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

  // With a selected seat (ADR-19): over the small sheet, or beside the card of the desktop.
  const WITH_SEAT = [
    [390, 812, { left: 6, right: 6, top: 64, bottom: 238 }],
    [390, 643, { left: 6, right: 6, top: 64, bottom: 238 }],
    [375, 568, { left: 6, right: 6, top: 64, bottom: 238 }],
    [320, 536, { left: 6, right: 6, top: 64, bottom: 238 }],
    [1440, 702, { left: 0, right: 375, top: 64, bottom: 80 }],
    [1280, 622, { left: 0, right: 375, top: 64, bottom: 80 }],
    [780, 574, { left: 0, right: 320, top: 64, bottom: 80 }],
  ] as const

  it.each(WITH_SEAT)(
    '%i×%i: a selected seat is in sight, and a tap finds it',
    (width, height, insets) => {
      const { engine, map } = measured(width, height, { insets })
      // Two labels into each other. The large ones of the desktop are close, so a corner may be.
      const slack = insets.right > 300 && width > 1000 ? 15 : 3
      const touching = (labels: typeof plain) =>
        labels.flatMap((a, i) =>
          labels.slice(i + 1).flatMap((b) => {
            const x = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
            const y = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
            return Math.min(x, y) > slack ? [a.id + b.id] : []
          }),
        )
      const plain = map['hits']!.labels
      const before = touching(plain)
      const places = [2, 8].flatMap((size) => [
        engine.standingGroup(size, 0, 5),
        engine.standingGroup(size, 8, 9),
        ...engine.geometry.sections.flatMap((section) =>
          section.rows.flatMap((_, row) => {
            const groups = section.soldOut ? [] : engine.rowGroups(section, row, size)
            return [groups[0], groups.at(-1)].filter((group) => !!group)
          }),
        ),
      ])
      expect(places.length).toBeGreaterThan(200)
      const wrong = places.flatMap((selection) => {
        map.set({ selection, duration: 0 })
        tick()
        const { labels, seats } = map['hits']!
        const spots = selection.pit
          ? [map.projection()(selection.x, selection.y, 0.1)]
          : selection.seats.map((seat) => seats.get(seat)!)
        const problems: string[] = []
        for (const [x, y] of spots) {
          if (
            x < 9 ||
            x > width - insets.right - 9 ||
            y < insets.top ||
            y > height - insets.bottom
          ) {
            problems.push('off the map')
          }
          const on = labels.find(
            (l) => x > l.x && x < l.x + l.width && y > l.y && y < l.y + l.height,
          )
          if (on) problems.push(`under ${on.id}`)
          const at = map.sectionAt([x, y])
          const id = at === 'P' ? 'P' : at?.id
          if (id !== selection.section.id) problems.push(`opens ${id}`)
        }
        const more = touching(labels).filter((pair) => !before.includes(pair))
        if (more.length) problems.push(`covers ${more.join()}`)
        return problems.length ? [`${selection.key}: ${[...new Set(problems)].join(', ')}`] : []
      })
      expect(wrong).toEqual([])
    },
  )

  // A seat is selected elsewhere (ADR-19): over the bar of a phone, or beside the card of the desktop.
  it.each([
    [390, 643, { left: 6, right: 6, top: 64, bottom: 246 }],
    [375, 568, { left: 6, right: 6, top: 64, bottom: 246 }],
    [320, 536, { left: 6, right: 6, top: 64, bottom: 246 }],
    [1440, 702, { left: 0, right: 375, top: 64, bottom: 130 }],
    [1280, 622, { left: 0, right: 375, top: 64, bottom: 130 }],
    [780, 574, { left: 0, right: 320, top: 64, bottom: 130 }],
  ])('%i×%i: every seat of another open section is free', (width, height, insets) => {
    const { engine, map } = measured(width, height, { insets })
    const hidden = engine.geometry.sections.flatMap((section) => {
      const other = engine.sectionsById[section.id === 'D' ? 'C' : 'D']!
      map.set({
        sectionId: section.id,
        selection: engine.placeInSection(other, 2),
        insets,
        duration: 0,
      })
      tick()
      const { seats } = map['hits']!
      return section.rows
        .flatMap((row) => row.seats)
        .filter((seat) => {
          const [x, y, metre] = seats.get(seat)!
          const r = metre * 0.3
          return (
            x - r < insets.left ||
            x + r > width - insets.right ||
            y - r < insets.top ||
            y + r > height - insets.bottom
          )
        })
        .map((seat) => seat.id)
    })
    expect(hidden).toEqual([])
  })

  it.each(SIZES)('%i×%i: no label is left in the open standing area', (width, height) => {
    const { map, drawn } = measured(width, height, { sectionId: 'P', insets: STANDING })
    expect(map['hits']!.labels).toEqual([])
    expect(drawn.filter((text) => text.includes('₺'))).toEqual([])
  })
})

// v1.2 session 5 (ADR-19). At 390×844 without the ribbon, with the insets of VenueMap.
describe('zoom steps', () => {
  const OVERVIEW = { left: 6, right: 6, top: 64, bottom: 148 }
  const openPhone = (state: MapState = {}) => {
    const { port } = createPair()
    const created = createMap(port, 390, 812)
    const { canvas, handlers, map } = created
    handlers.section.mockImplementation((sectionId) => map.set({ sectionId }))
    map.set({ insets: OVERVIEW, overviewInsets: OVERVIEW, ...state, duration: 0 })
    tick()
    const drag = ([x, y]: MapPoint, dx: number, dy: number) => {
      const send = (type: string, clientX: number, clientY: number) =>
        canvas.dispatchEvent(
          new PointerEvent(type, { clientX, clientY, pointerId: 1, pointerType: 'touch' }),
        )
      send('pointerdown', x, y)
      send('pointermove', x + dx, y + dy)
      send('pointerup', x + dx, y + dy)
      tick()
    }
    const whole = map.overview().scale
    return { ...created, engine: port, drag, whole, zoom: () => map.camera!.scale / whole }
  }
  const press = (map: MapView, direction: 1 | -1) => {
    map.step(direction)
    finishGlide()
  }

  it('are 1, 2, 4 and 7 times the overview, and end there', () => {
    const { map, zoom } = openPhone()
    const seen = [zoom()]
    expect(map.canStep(-1)).toBe(false)
    for (let i = 0; i < 3; i++) {
      press(map, 1)
      seen.push(zoom())
    }
    expect(map.canStep(1)).toBe(false)
    press(map, 1)
    for (let i = 0; i < 4; i++) {
      seen.push(zoom())
      press(map, -1)
    }
    expect(seen.map((value) => Number(value.toFixed(3)))).toEqual([1, 2, 4, 7, 7, 4, 2, 1])
    expect(rounded(map.camera!)).toEqual(rounded(map.overview()))
  })

  it('add up when pressed quickly, in 320 ms', () => {
    const { map, zoom } = openPhone()
    map.step(1)
    tick(100)
    map.step(1)
    tick(310)
    expect(frames.size).toBe(1)
    tick(10)
    expect(frames.size).toBe(0)
    expect(zoom()).toBeCloseTo(4)
  })

  it('jump with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { map, zoom } = openPhone()
    map.step(1)
    expect(zoom()).toBeCloseTo(2)
    map.step(-1)
    expect(map.camera).toEqual(map.overview())
  })

  it('zoom inside a section, and − at the lowest step closes it', () => {
    const { handlers, map, zoom } = openPhone({ sectionId: 'D' })
    press(map, -1)
    expect(zoom()).toBeCloseTo(2)
    expect(handlers.section).not.toHaveBeenCalled()
    press(map, -1)
    expect(handlers.section.mock.calls).toEqual([[null]])
    expect(rounded(map.camera!)).toEqual(rounded(map.overview()))
  })

  it('do not depend on the seat panel', () => {
    const { engine, map, zoom } = openPhone({ sectionId: 'D' })
    const group = engine.placeInSection(engine.sectionsById.D!, 2)
    map.set({ selection: group, insets: { ...OVERVIEW, bottom: 576 }, duration: 0 })
    press(map, 1)
    expect(zoom()).toBeCloseTo(7)
  })

  it('start at what shows on the overview with a selected seat', () => {
    const { port } = createPair()
    const { map } = createMap(port, 375, 568)
    const insets = { left: 6, right: 6, top: 64, bottom: 238 }
    const selection = port.placeInSection(port.sectionsById.D!, 2)
    map.set({ selection, insets, overviewInsets: insets, duration: 0 })
    tick()
    const { scale } = map.camera!
    expect(map.canStep(-1)).toBe(false)
    map.step(1)
    finishGlide()
    expect(map.camera!.scale).toBeCloseTo(2 * scale)
    map.step(-1)
    finishGlide()
    expect(map.camera!.scale).toBeCloseTo(scale)
  })

  it('never pass 74 px per metre, also where that is under 7 times', () => {
    const { map } = open()
    for (let i = 0; i < 5; i++) press(map, 1)
    expect(map.camera!.scale).toBeCloseTo(74)
    expect(map.canStep(1)).toBe(false)
  })

  it('are 1, 1.4 and 1.9 times the overview on desktop, or the open section', () => {
    const zoom = { steps: [1, 1.4, 1.9], ofView: true }
    const { map, handlers } = open({ zoom })
    handlers.section.mockImplementation((sectionId) => map.set({ sectionId }))
    const seen = () => {
      const base = map.camera!.scale
      const scales = [1]
      while (map.canStep(1)) {
        press(map, 1)
        scales.push(Number((map.camera!.scale / base).toFixed(2)))
      }
      while (map.camera!.scale > base * 1.01) press(map, -1)
      return scales
    }
    expect(seen()).toEqual([1, 1.4, 1.9])
    map.set({ sectionId: 'D', duration: 0 })
    tick()
    // A section is shown close already, so the steps end at 74 px per metre.
    expect(seen()).toEqual([1, Number((74 / map.camera!.scale).toFixed(2))])
    press(map, -1)
    expect(handlers.section.mock.calls).toEqual([[null]])
    expect(rounded(map.camera!)).toEqual(rounded(map.overview()))
  })

  it('let the overview be dragged above 1×, but not off the screen', () => {
    const { drag, handlers, map } = openPhone()
    drag([200, 400], 50, 0)
    expect(map.camera).toEqual(map.overview())
    press(map, 1)
    const before = map.camera!
    drag([200, 400], 50, 0)
    expect(map.camera!.x).toBeCloseTo(before.x - 50 / before.scale)
    drag([200, 400], 5000, 5000)
    expect([map.camera!.x, map.camera!.y]).toEqual([-34, -4])
    expect(handlers.section).not.toHaveBeenCalled()

    press(map, -1)
    expect(rounded(map.camera!)).toEqual(rounded(map.overview()))
    drag([200, 400], 50, 0)
    expect(rounded(map.camera!)).toEqual(rounded(map.overview()))
  })

  it.each([1, 2, 3])('keep the prices, and a tap still opens a block (%i ×)', (presses) => {
    const { engine, handlers, map } = openPhone()
    for (let i = 0; i < presses; i++) press(map, 1)
    const { labels } = map['hits']!
    expect(labels).toHaveLength(engine.geometry.sections.length + 1)
    const c = labels.find(({ id }) => id === 'C')!
    // The labels of blocks off the screen are off it too.
    expect(labels.find(({ id }) => id === 'F')!.x).toBeLessThan(0)
    map.click([c.x + c.width / 2, c.y + c.height / 2], true)
    expect(handlers.section.mock.calls).toEqual([['C']])
    finishGlide()
    expect(map['hits']!.labels).toEqual([])
  })

  it('leave the pinch free on the zoomed overview, down to the whole one', () => {
    const { canvas, handlers, map, zoom } = openPhone()
    press(map, 1)
    const send = (type: string, pointerId: number, clientX: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, { clientX, clientY: 400, pointerId, pointerType: 'touch' }),
      )
    send('pointerdown', 1, 100)
    send('pointerdown', 2, 200)
    send('pointermove', 2, 250)
    expect(zoom()).toBeCloseTo(3)
    send('pointermove', 2, 130)
    finishGlide()
    expect(rounded(map.camera!)).toEqual(rounded(map.overview()))
    expect(handlers.section).not.toHaveBeenCalled()
  })
})

describe('a tap in an open section', () => {
  const tapAll = (sectionId: string, groupSize: number) => {
    const created = open({ sectionId, groupSize })
    const { handlers, map } = created
    let taps = 0
    for (let x = 5; x < WIDTH; x += 9) {
      for (let y = 5; y < HEIGHT; y += 9) {
        const section = map.sectionAt([x, y])
        if (section === 'P' || section?.id !== sectionId) continue
        taps++
        map.click([x, y], true)
      }
    }
    return { ...created, handlers, taps }
  }

  it.each(['A', 'C', 'D', 'F', 'H', 'L', 'R'])('always finds a place in %s', (id) => {
    const { handlers, taps } = tapAll(id, 2)
    expect(taps).toBeGreaterThan(100)
    expect(handlers.pick).toHaveBeenCalledTimes(taps)
    expect(handlers.pick.mock.calls.every(([group]) => group.section.id === id)).toBe(true)
    expect(handlers.fail).not.toHaveBeenCalled()
  })

  it('reports a sold-out section wherever it is tapped', () => {
    const { handlers, taps } = tapAll('B', 2)
    expect(handlers.fail).toHaveBeenCalledTimes(taps)
    expect(handlers.pick).not.toHaveBeenCalled()
  })

  it('takes the nearest place for a sold seat, where a mouse is offered it', () => {
    const { engine, handlers, map, pointer, pointOfSeat } = open({ sectionId: 'D', groupSize: 2 })
    const sold = engine.sectionsById
      .D!.rows.flatMap((r) => r.seats)
      .find((s) => s.state === 'sold')!
    const nearest = engine.nearestGroup(sold, 2, sold.sectionRef)!
    const point = pointOfSeat(sold.id)
    pointer('pointerdown', point)
    pointer('pointerup', point)
    expect(handlers.pick).not.toHaveBeenCalled()
    expect(handlers.fail.mock.calls.map(([seat, group]) => [seat.id, group?.key])).toEqual([
      [sold.id, nearest.key],
    ])
    pointer('pointerdown', point, { pointerType: 'touch' })
    pointer('pointerup', point, { pointerType: 'touch' })
    expect(handlers.pick.mock.calls.map(([group]) => group.key)).toEqual([nearest.key])
    expect(handlers.fail).toHaveBeenCalledOnce()
    expect(map.seatAt(point)).toBe(sold)
  })

  it('chooses a wheelchair place only when that seat is tapped', () => {
    const { engine, handlers, map, pointOfSeat } = open({ groupSize: 1 })
    const seats = engine.allSeats.filter((seat) => seat.state === 'accessible')
    expect(seats.length).toBeGreaterThan(0)
    for (const seat of seats) {
      map.set({ sectionId: seat.sectionRef.id, duration: 0 })
      tick()
      handlers.pick.mockClear()
      const [x, y] = pointOfSeat(seat.id)
      map.click([x, y], true)
      expect(handlers.pick.mock.calls[0]![0].seats).toEqual([seat])
      for (const [dx, dy] of [
        [0, 45],
        [0, -45],
        [45, 0],
        [-45, 0],
      ] as const) {
        handlers.pick.mockClear()
        if (map.seatAt([x + dx, y + dy])?.state === 'accessible') continue
        map.click([x + dx, y + dy], true)
        const accessible = handlers.pick.mock.calls.filter(
          ([group]) => 'accessible' in group && group.accessible,
        )
        expect(accessible).toEqual([])
      }
    }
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

describe('the suggestions', () => {
  /** An open section, zoomed by hand. */
  function zoomed() {
    const { port } = createPair()
    const made = createMap(port)
    const insets = { left: 0, right: 0, top: 64, bottom: 130 }
    made.map.set({ sectionId: 'D', insets, duration: 0 })
    finishGlide()
    made.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -200, cancelable: true }))
    finishGlide()
    const groups = port.recommend(2).map(({ group }) => group)
    const cam = { ...made.map.camera! }
    const usual = made.map.target()
    expect(cam.scale).toBeGreaterThan(usual.scale * 1.1)
    return { ...made, insets, groups, cam, usual }
  }
  const SUGGESTING = { left: 0, right: 520, top: 76, bottom: 20 }
  /** The end of a glide may be off by a rounding. */
  const rounded = (cam: Readonly<MapCamera> | null) =>
    Object.entries(cam!)
      .map(([key, value]: [string, number]) => `${key} ${value.toFixed(6)}`)
      .toSorted()

  it('on the drawn map give back the camera that was there', () => {
    const { map, insets, groups, cam } = zoomed()
    const suggested = { groups, active: 0, drawn: true }
    map.set({ sectionId: null, insets: SUGGESTING, suggested })
    finishGlide()
    expect(rounded(map.camera)).toEqual(rounded(map.overview()))
    // Another active place moves nothing.
    map.set({ sectionId: null, insets: SUGGESTING, suggested: { ...suggested, active: 2 } })
    finishGlide()
    expect(rounded(map.camera)).toEqual(rounded(map.overview()))

    map.set({ sectionId: 'D', insets, suggested: null })
    finishGlide()
    expect(rounded(map.camera)).toEqual(rounded(cam))
  })

  it('do not, for another place or on the flat map of a phone', () => {
    const one = zoomed()
    one.map.set({
      sectionId: null,
      insets: SUGGESTING,
      suggested: { groups: one.groups, active: 0, drawn: true },
    })
    one.map.set({
      sectionId: one.groups[0]!.section.id,
      selection: one.groups[0],
      insets: one.insets,
      suggested: null,
    })
    finishGlide()
    expect(rounded(one.map.camera)).toEqual(rounded(one.map.target()))

    const phone = zoomed()
    phone.map.set({
      sectionId: null,
      insets: SUGGESTING,
      suggested: { groups: phone.groups, active: 0 },
    })
    phone.map.set({ sectionId: 'D', insets: phone.insets, suggested: null })
    finishGlide()
    expect(rounded(phone.map.camera)).toEqual(rounded(phone.usual))
  })
})

describe('the word "Sahne" on the map of a phone', () => {
  // The width of the word in its font, measured in a browser, and the height of its capital.
  const boxOf = (size: number): [number, number] => [size * 3.2, size * CAPS]

  it.each([
    [390, 643],
    [375, 568],
    [320, 536],
    [879, 688],
  ])('has no line of a cone through it, %i×%i', (width, height) => {
    const { port } = createPair()
    const { map } = createMap(port, width, height)
    const groups = port.recommend(2).map(({ group }) => group)
    // The cards leave the map a height of 254 px on every phone.
    const insets = { left: 0, right: 0, top: 56, bottom: height - 254 }
    map.set({ sectionId: null, insets, suggested: { groups, active: 0 }, duration: 0 })
    tick()
    const project = map.projection()
    const at = (x: number, y: number) => project(x, y, 1.5)
    const box = boxOf(Math.min(16, Math.max(12, at(0, -5)[2] * 3.6)))
    const sides = new Set<number>()
    const crossed = port.allSeats.filter((seat) => {
      const side = wordSide(seat)
      if (!side) return false
      sides.add(side)
      const [a, b] = coneEnds(seat).map((end) => at(...end)) as [Projected, Projected]
      /** How far a point is from the line across the stage, and on which side. */
      const from = (x: number, y: number) =>
        ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) /
        Math.hypot(b[0] - a[0], b[1] - a[1])
      // The whole cone is on the side of the seat. The word is on the other one, past the stroke.
      const [eyeX, eyeY] = project(seat.x, seat.y, seat.z)
      const seatSide = Math.sign(from(eyeX, eyeY))
      const [x, y] = wordAt(side, project, box)
      return [-0.5, 0.5].some((i) =>
        [-0.5, 0.5].some((j) => from(x + i * box[0], y + j * box[1]) * seatSide > -1),
      )
    })
    // Both blocks have seats whose cone lies across the stage.
    expect(sides).toEqual(new Set([-1, 1]))
    expect(crossed.map(({ id }) => id)).toEqual([])
  })

  it('stays in the middle for a place in front of the stage', () => {
    const { port } = createPair()
    const front = port.allSeats.filter(({ id }) => !/^[LR]/.test(id))
    expect(front.filter((seat) => wordSide(seat))).toEqual([])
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
