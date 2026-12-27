import { describe, expect, it } from 'vitest'

import { afterStep, afterTap, sheetHeights, snapTo, speedAt } from '../useSheetSnap'

describe('the heights of the sheet', () => {
  it.each([
    [844, { small: 166, half: 416, full: 748 }],
    [667, { small: 166, half: 414, full: 571 }],
    [568, { small: 166, half: 352, full: 472 }],
  ])('on a screen of %i px', (viewport, heights) => {
    expect(sheetHeights(viewport)).toEqual(heights)
  })
})

describe('snapTo', () => {
  const heights = sheetHeights(844)

  it.each([
    [166, 'small'],
    [290, 'small'],
    [292, 'half'],
    [581, 'half'],
    [583, 'full'],
    [748, 'full'],
  ])('released at %i px goes to the nearest: %s', (height, size) => {
    expect(snapTo(height, 0, heights)).toBe(size)
    expect(snapTo(height, 0.5, heights)).toBe(size) // not yet a flick
    expect(snapTo(height, -0.5, heights)).toBe(size)
  })

  it.each([
    [180, 0.51, 'half'],
    [430, 0.51, 'full'],
    [748, 0.51, 'full'],
    [740, -0.51, 'half'],
    [400, -0.51, 'small'],
    [166, -0.51, 'small'],
  ])('a flick at %i px with %f px/ms goes to %s', (height, speed, size) => {
    expect(snapTo(height, speed, heights)).toBe(size)
  })
})

describe('speedAt', () => {
  const samples = [0, 40, 80, 120].map((time) => ({ time, height: 200 + time }))

  it('is the speed of the last 100 ms, with its direction', () => {
    expect(speedAt(120, samples)).toBe(1)
    const down = samples.map(({ time, height }) => ({ time, height: -height }))
    expect(speedAt(120, down)).toBe(-1)
  })

  it('is 0 without a recent movement', () => {
    expect(speedAt(300, samples)).toBe(0)
    expect(speedAt(0, [])).toBe(0)
  })
})

describe('the handle', () => {
  it('a tap goes small, half, full, half', () => {
    expect((['small', 'half', 'full'] as const).map(afterTap)).toEqual(['half', 'full', 'half'])
  })

  it('an arrow key goes one height and stops at the ends', () => {
    const sizes = ['small', 'half', 'full'] as const
    expect(sizes.map((size) => afterStep(size, 1))).toEqual(['half', 'full', 'full'])
    expect(sizes.map((size) => afterStep(size, -1))).toEqual(['small', 'small', 'half'])
  })
})
