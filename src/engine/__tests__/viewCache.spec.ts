// @vitest-environment node
// The view cache must never change an answer: each result equals that of a fresh engine (ADR-15).
import { describe, expect, it } from 'vitest'

import { createVenueEngine } from '..'
import { createSight, VIEW_CACHE_CAP } from '../sight'
import type { ViewPlace } from '../SeatView'
import { geometry } from './oracle'

const cold = (place: ViewPlace) => createVenueEngine(geometry).describeView(place)

const point = { x: 0, y: 20, eye: 4 }
// Two clicks in the standing area, 1 cm apart: a tower hides part of the stage from only one.
const { standingGroup } = createVenueEngine(geometry)

describe('view cache', () => {
  it.each<[string, ViewPlace, ViewPlace]>([
    ['visibleShare', { ...point, visibleShare: 100 }, { ...point, visibleShare: 80 }],
    ['given and computed share', { ...point, visibleShare: 80 }, { ...point, visibleShare: null }],
    ['points 1 cm apart', standingGroup(1, -11.7549, 1.505), standingGroup(1, -11.7451, 1.505)],
  ])('keeps places apart that differ in %s, in either order', (_, first, second) => {
    expect(cold(first).rating).not.toBe(cold(second).rating)
    for (const order of [
      [first, second],
      [second, first],
    ]) {
      const { describeView } = createVenueEngine(geometry)
      for (const place of order) expect(describeView(place)).toStrictEqual(cold(place))
    }
  })
  it('never holds more than the cap, and drops the least recently used', () => {
    const { describeView, cachedViews } = createSight(createVenueEngine(geometry).geometry)
    const at = (i: number) => describeView({ ...point, visibleShare: i / 100 })
    const first = at(0)
    const second = at(1)
    let most = 0
    for (let i = 2; i < VIEW_CACHE_CAP + 100; i++) {
      at(i)
      expect(at(0)).toBe(first)
      most = Math.max(most, cachedViews())
    }
    expect(most).toBe(VIEW_CACHE_CAP)
    expect(at(1)).not.toBe(second)
  })
})
