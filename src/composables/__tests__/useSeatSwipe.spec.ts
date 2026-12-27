import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useEngine } from '../useEngine'
import { commits, shareOf, sideOf, useSeatSwipe, type SwipeView } from '../useSeatSwipe'

const WIDTH = 350

describe('commits', () => {
  it.each([
    [76, 0, false],
    [77, 0, true],
    [-77, 0, true],
    [77, 0.44, true],
    [20, 0.44, false],
    [20, 0.45, true],
    [-20, -0.45, true],
    // A flick back to the start.
    [200, -0.45, false],
    [-200, 0.45, false],
  ])('%i px at %f px/ms on 350 px: %s', (dx, speed, expected) => {
    expect(commits(dx, speed, WIDTH)).toBe(expected)
  })
})

describe('shareOf', () => {
  it('is the way of the finger over the width, at most all of it', () => {
    expect(shareOf(-175, WIDTH, true)).toBe(0.5)
    expect(shareOf(500, WIDTH, true)).toBe(1)
  })
  it('is 22% of that at the end of a row', () => {
    expect(shareOf(175, WIDTH, false)).toBeCloseTo(0.11)
    expect(shareOf(500, WIDTH, false)).toBeCloseTo(0.22)
  })
})

describe('useSeatSwipe', () => {
  let scope: EffectScope
  let time = 0
  const view = { between: vi.fn<SwipeView['between']>(), back: vi.fn<SwipeView['back']>() }
  const element = { clientWidth: WIDTH, setPointerCapture: vi.fn<(id: number) => void>() }
  const event = (x: number, y = 0, pointerId = 1) =>
    ({
      pointerId,
      button: 0,
      clientX: x,
      clientY: y,
      timeStamp: time,
      currentTarget: element,
    }) as unknown as PointerEvent

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    time = 0
    scope = effectScope()
  })
  afterEach(() => scope.stop())

  const start = (id: string, size = 1) => {
    const engine = useEngine()
    const flow = useFlowStore()
    const seat = engine.allSeats.find((s) => s.id === id)!
    flow.pick(engine.fitGroup(seat, size)!)
    return { engine, flow, swipe: use() }
  }
  const use = () => scope.run(() => useSeatSwipe(() => useFlowStore().selection!, { value: view }))!

  /** A slow swipe that stops before the release. */
  const drag = (swipe: ReturnType<typeof use>, dx: number) => {
    swipe.pointerdown(event(200))
    time += 200
    swipe.pointermove(event(200 + dx))
    time += 200
    swipe.pointerup(event(200 + dx))
  }

  it('a swipe to the left goes to the seat on the right', () => {
    expect([sideOf(-1), sideOf(1)]).toEqual(['right', 'left'])
    const { engine, flow, swipe } = start('D7-4')
    const next = engine.moveGroup(flow.selection!, 'right')!
    drag(swipe, -100)
    expect(view.between).toHaveBeenCalledWith(
      expect.objectContaining({ x: next.x, y: next.y }),
      100 / WIDTH,
    )
    expect(flow.selection!.key).toBe(next.key)
    expect(view.back).not.toHaveBeenCalled()
  })

  it('in Sağ Yan the numbers run the other way', () => {
    const engine = useEngine()
    const seat = engine.sectionsById.R!.rows[0]!.seats.find((s, i, all) =>
      [all[i - 1], s, all[i + 1]].every((n) => n && engine.fitGroup(n, 1)),
    )!
    const { flow, swipe } = start(seat.id)
    drag(swipe, -100)
    expect(flow.selection!.seats[0]!.index).toBeLessThan(seat.index)
    drag(swipe, 100)
    expect(flow.selection!.seats[0]!.id).toBe(seat.id)
  })

  it('a short swipe returns', () => {
    const { flow, swipe } = start('D7-4')
    const { key } = flow.selection!
    drag(swipe, -60)
    expect(flow.selection!.key).toBe(key)
    expect(view.back).toHaveBeenCalledOnce()
  })

  it('at the end of a row it resists and returns, however far it goes', () => {
    const { engine, flow, swipe } = start('D7-4')
    for (let next: Group | null; (next = engine.moveGroup(flow.selection!, 'right'));) {
      flow.pick(next)
    }
    const last = flow.selection!
    drag(swipe, -WIDTH)
    expect(view.between).toHaveBeenCalledWith(engine.pointBeside(last, 'right'), 0.22)
    expect(flow.selection).toBe(last)
    expect(view.back).toHaveBeenCalledOnce()
  })

  it('in the standing area it is a step of 1.4 m', () => {
    const flow = useFlowStore()
    flow.pick(useEngine().standingGroup(2, 0, 5))
    drag(use(), -100)
    expect(flow.selection!.x).toBeCloseTo(1.4)
  })

  it('quick swipes, each during the settle of the last, move one seat each', () => {
    const { engine, flow, swipe } = start('D7-4')
    let expected: Group = flow.selection!
    for (let i = 0; i < 3; i++) {
      expected = engine.moveGroup(expected, 'right')!
      swipe.pointerdown(event(200))
      time += 16
      swipe.pointermove(event(180))
      time += 16
      swipe.pointermove(event(160))
      swipe.pointerup(event(160))
      time += 16
    }
    expect(flow.selection!.key).toBe(expected.key)
  })

  it('leaves up and down to the sheet, and ignores a second finger', () => {
    const { flow, swipe } = start('D7-4')
    const { key } = flow.selection!
    swipe.pointerdown(event(200))
    swipe.pointermove(event(204, 30))
    swipe.pointermove(event(50, 30))
    swipe.pointerup(event(50, 30))
    expect(view.between).not.toHaveBeenCalled()

    swipe.pointerdown(event(200))
    swipe.pointerdown(event(300, 0, 2))
    swipe.pointermove(event(100, 0, 2))
    swipe.pointerup(event(100, 0, 2))
    expect(view.between).not.toHaveBeenCalled()
    expect(flow.selection!.key).toBe(key)
  })

  it('returns when the browser takes the gesture over', () => {
    const { flow, swipe } = start('D7-4')
    const { key } = flow.selection!
    swipe.pointerdown(event(200))
    swipe.pointermove(event(50))
    swipe.pointercancel(event(50))
    swipe.pointerup(event(50))
    expect(view.back).toHaveBeenCalledOnce()
    expect(flow.selection!.key).toBe(key)
  })

  it('an arrow key during a swipe ends it', () => {
    const { engine, flow, swipe } = start('D7-4')
    const next = engine.moveGroup(flow.selection!, 'forward')!
    swipe.pointerdown(event(200))
    swipe.pointermove(event(100))
    flow.move('forward')
    swipe.pointerup(event(0))
    expect(flow.selection!.key).toBe(next.key)
  })
})
