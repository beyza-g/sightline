// @vitest-environment node
// Exact parity with design/engine.js (ADR-3). Calls are made on both engines in the same order.
import { isDeepStrictEqual } from 'node:util'

import { describe, expect, it } from 'vitest'

import { createVenueEngine, type Direction, type Group } from '..'
import { PIT_BOUNDS } from '../venue'
import { createBlockers } from '../sight'
import { createPair, geometry } from './oracle'

const DIRECTIONS: Direction[] = ['left', 'right', 'forward', 'back']
const SIZES = [1, 2, 3, 4, 5, 6, 7, 8]

/** A group without its links into the venue graph. */
const plain = (group: Group | null) => {
  if (!group) return null
  const { section, seats, ...rest } = group
  return {
    ...rest,
    row: 'row' in group ? group.row.row : undefined,
    section: section.id,
    seats: seats.map((s) => s.id),
  }
}

/** Collects differences instead of one expect per value, which would be too slow. */
function createChecker() {
  const mismatches: string[] = []
  let checked = 0
  return {
    same(label: string, actual: unknown, expected: unknown) {
      checked++
      if (!isDeepStrictEqual(actual, expected) && mismatches.length < 20) mismatches.push(label)
    },
    result: () => ({ mismatches, checked }),
  }
}

describe('oracle parity', () => {
  it('venue data, blockers and demo scene', () => {
    const { oracle, port } = createPair()
    const { internals } = oracle
    expect(port.scene.pitCrowd).toStrictEqual(internals.pitCrowd)
    expect(port.scene.crowd).toStrictEqual(internals.crowd)
    expect(port.scene.trees).toStrictEqual(internals.trees)
    expect(createBlockers(port.geometry)).toStrictEqual(internals.blockers)
    expect(PIT_BOUNDS).toStrictEqual(internals.PIT_BOUNDS)
    const sale = (s: (typeof port.allSeats)[number]) => [s.id, s.state, s.restricted, s.price]
    expect(port.allSeats.map(sale)).toStrictEqual(oracle.allSeats.map(sale))
    expect(port.geometry.sections.map((s) => [s.bounds, s.categoryInfo])).toStrictEqual(
      oracle.geometry.sections.map((s) => [s.bounds, s.categoryInfo]),
    )
    expect(
      port.allSeats.map((s) => [s.id, s.rowIndex, s.index, s.z, s.rowRef.seats.length]),
    ).toStrictEqual(
      oracle.allSeats.map((s) => [s.id, s.rowIndex, s.index, s.z, s.rowRef.seats.length]),
    )
  })

  it('does not change the geometry it is given', () => {
    const before = JSON.stringify(geometry)
    createVenueEngine(geometry)
    expect(JSON.stringify(geometry)).toBe(before)
  })

  it('every seat × N 1–8: fit, view, moves, compare', { timeout: 300_000 }, () => {
    const { oracle, port } = createPair()
    const check = createChecker()
    for (const size of SIZES) {
      const mine = port.recommend(size)
      const theirs = oracle.recommend(size)
      check.same(
        `recommend ${size}`,
        mine.map((r) => [r.title, plain(r.group)]),
        theirs.map((r) => [r.title, plain(r.group)]),
      )

      port.allSeats.forEach((seat, i) => {
        const label = `${seat.id} x${size}`
        const other = oracle.allSeats[i]!
        const a = port.fitGroup(seat, size)
        const b = oracle.fitGroup(other, size)
        check.same(`fit ${label}`, plain(a), plain(b))
        check.same(
          `nearest ${label}`,
          plain(port.nearestGroup(seat, size, seat.sectionRef)),
          plain(oracle.nearestGroup(other, size, other.sectionRef)),
        )
        if (!a || !b) return
        check.same(`view ${label}`, port.describeView(a), oracle.describeView(b))
        check.same(`label ${label}`, port.placeLabel(a), oracle.placeLabel(b))
        check.same(`price ${label}`, port.priceBreakdown(a), oracle.priceBreakdown(b))
        for (const direction of DIRECTIONS) {
          const nextA = port.moveGroup(a, direction)
          const nextB = oracle.moveGroup(b, direction)
          check.same(`move ${direction} ${label}`, plain(nextA), plain(nextB))
          if (nextA && nextB) {
            check.same(
              `view after ${direction} ${label}`,
              port.describeView(nextA),
              oracle.describeView(nextB),
            )
          }
        }
        const columnsA = port.compareList(a, size)
        const columnsB = oracle.compareList(b, size)
        check.same(`compare ${label}`, columnsA.map(plain), columnsB.map(plain))
        check.same(
          `differences ${label}`,
          columnsA.map((g) => port.compareDifferences(a, g)),
          columnsB.map((g) => oracle.compareDifferences(b, g)),
        )
      })
      check.same(
        `compare without a selection ${size}`,
        port.compareList(null, size).map(plain),
        oracle.compareList(null, size).map(plain),
      )
    }
    const { mismatches, checked } = check.result()
    expect(mismatches).toEqual([])
    console.log('checked', checked)
    expect(checked).toBeGreaterThanOrEqual(2012 * 8 * 2)
  })

  it('line of sight from every seat', () => {
    const { oracle, port } = createPair()
    const check = createChecker()
    for (const s of port.allSeats) {
      check.same(s.id, port.lineOfSight([s.x, s.y, s.eye]), oracle.lineOfSight([s.x, s.y, s.eye]))
    }
    const { mismatches, checked } = check.result()
    expect(mismatches).toEqual([])
    console.log('checked', checked)
    expect(checked).toBeGreaterThanOrEqual(2012)
  })

  it('standing area and scroll journey', () => {
    const { oracle, port } = createPair()
    const check = createChecker()
    for (const size of SIZES) {
      for (let x = -14; x <= 14; x += 0.7) {
        for (let y = 0; y <= 15; y += 0.7) {
          const a = port.standingGroup(size, x, y)
          const b = oracle.standingGroup(size, x, y)
          const label = `${a.key}`
          check.same(label, plain(a), plain(b))
          check.same(`view ${label}`, port.describeView(a), oracle.describeView(b))
          for (const direction of DIRECTIONS) {
            check.same(
              `move ${direction} ${label}`,
              plain(port.moveGroup(a, direction)),
              plain(oracle.moveGroup(b, direction)),
            )
          }
        }
      }
    }
    for (let i = 0; i <= 1000; i++) {
      const a = port.journeyCamera(i / 1000)
      check.same(`journey ${i}`, a, oracle.journeyCamera(i / 1000))
      check.same(
        `journey view ${i}`,
        port.describeView(a),
        oracle.describeView(oracle.journeyCamera(i / 1000)),
      )
    }
    const { mismatches, checked } = check.result()
    expect(mismatches).toEqual([])
    console.log('checked', checked)
    expect(checked).toBeGreaterThanOrEqual(1000)
  })
})
