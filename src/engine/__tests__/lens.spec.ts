// @vitest-environment node
// The seat view never shows less of the stage than the seat sees (ADR-19).
import { describe, expect, it } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '..'
import { STAGE_CENTRED, sharedReach, stageReach, WIDEST } from '../lens'
import { createShot, dropFor, type ViewCamera } from '../render/shot'

const engine = createVenueEngine(geometryJson as unknown as VenueGeometry)
const { geometry, describeView } = engine
const LIMIT = Math.tan((WIDEST / 2) * (Math.PI / 180))

const shot = (width: number, height: number, cam: ViewCamera) =>
  createShot({} as CanvasRenderingContext2D, width, height, cam)
const reachOf = (place: Parameters<typeof describeView>[0]) =>
  stageReach(geometry, place, describeView(place).screens)

/** The small and the wide card of Compare, and the ticket with what is above it. */
const BOXES = [
  { width: 171, height: 120, frame: undefined },
  { width: 366, height: 168, frame: undefined },
  { width: 390, height: 643, frame: { left: 0, width: 390, height: 325 } },
]

describe('the lens for the whole stage', () => {
  it.each(BOXES)('has both sides of the stage in $width×$height, from every seat', (box) => {
    const { width, height, frame } = box
    const missing: string[] = []
    for (const seat of engine.allSeats) {
      const { project } = shot(width, height, { ...seat, reach: reachOf(seat), frame })
      for (const x of [-11, 11]) {
        for (const y of [0, -9]) {
          const at = project([x, y, 1.5])[0]
          if (at < 0 || at > width) missing.push(`${seat.id}: ${at}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('has the side screens that a seat sees, up to the widest lens', () => {
    const missing: string[] = []
    let checked = 0
    for (const seat of engine.allSeats) {
      const reach = reachOf(seat)
      if (reach >= LIMIT) continue
      const { project } = shot(171, 169, { ...seat, reach })
      const seen = describeView(seat).screens
      for (const { id, x, y } of geometry.screens) {
        if (seen[id] < 8) continue
        for (const edge of x) {
          const at = project([edge, y, 5])[0]
          if (at < 0 || at > 171) missing.push(`${seat.id}, ${id}: ${at}`)
          checked++
        }
      }
    }
    expect(missing).toEqual([])
    expect(checked).toBeGreaterThan(1000)
  })

  it('stops at 110 degrees close to the stage', () => {
    expect(reachOf(engine.standingGroup(2, 0, 1.6))).toBeCloseTo(LIMIT)
    expect(reachOf(engine.standingGroup(2, 10, 2))).toBeCloseTo(LIMIT)
  })

  it('puts the stage halfway up in Compare, without a change of the lens', () => {
    const off: string[] = []
    for (const { width, height } of BOXES.slice(0, 2)) {
      for (const seat of engine.allSeats) {
        const cam = { ...seat, reach: reachOf(seat) }
        const usual = shot(width, height, cam)
        const centred = shot(width, height, { ...cam, level: STAGE_CENTRED })
        const [top, bottom] = [11.8, 0].map((z) => centred.project([0, -2.5, z])[1])
        if (Math.abs((top! + bottom!) / 2 - height / 2) > 0.01)
          off.push(`${seat.id}: ${top}, ${bottom}`)
        if (centred.focal !== usual.focal) off.push(`${seat.id}: ${centred.focal}`)
      }
    }
    expect(off).toEqual([])
  })

  it('is never closer than the lens of the other views', () => {
    const closer: string[] = []
    for (const { width, height } of BOXES) {
      for (const seat of engine.allSeats) {
        const usual = shot(width, height, seat).focal
        const whole = shot(width, height, { ...seat, reach: reachOf(seat) }).focal
        if (whole > usual) closer.push(`${seat.id}: ${whole} over ${usual}`)
      }
    }
    expect(closer).toEqual([])
  })

  it('keeps the stage above the ticket of the confirmation on desktop, from every seat', () => {
    const covered: string[] = []
    for (const [width, height, free] of [
      [1440, 516, 512],
      [1280, 458, 432],
    ] as const) {
      const frame = { left: 0, width, height: free }
      for (const seat of engine.allSeats) {
        const { project } = shot(width, height, { ...seat, reach: reachOf(seat), frame })
        const front = Math.max(...[-11, 11].map((x) => project([x, 0, 1.5])[1]))
        if (front > free) covered.push(`${seat.id}: ${front} of ${free}`)
      }
    }
    expect(covered).toEqual([])
  })

  it('looks up a little in the standing area, through the same lens, and keeps the band', () => {
    const wrong: string[] = []
    const places = [-9, -5, 0, 5, 9].flatMap((x) =>
      [1.6, 3, 5, 8, 12].map((y) => engine.standingGroup(2, x, y)),
    )
    for (const [width, height] of [
      [824, 615],
      [808, 535],
      [358, 238],
      [343, 163],
      [343, 141],
    ] as const) {
      for (const place of places) {
        const cam = { ...place, reach: reachOf(place) }
        const drop = dropFor(0.12, {} as CanvasRenderingContext2D, width, height, cam)
        const [usual, tilted] = [shot(width, height, cam), shot(width, height, { ...cam, drop })]
        if (tilted.focal !== usual.focal) wrong.push(`${place.key}: another lens`)
        // Only a low picture has less room than the whole tilt.
        if (drop < 0 || (height > 500 && drop !== 0.12)) wrong.push(`${place.key}: ${drop}`)
        // The singer, from the feet to the head.
        for (const z of [1.5, 3.4]) {
          const at = tilted.project([0, -2.5, z])[1]
          if (at < 0 || at > height) wrong.push(`${place.key}: ${at} of ${height}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it('is one lens for the three views of Compare on desktop, with the whole stage from every seat', () => {
    // An own limit of 90 degrees. The seats of a group are beside each other, so one stands for it.
    const missing: string[] = []
    const [width, height] = [395, 320]
    // Within half a pixel: the far corner from L1-8 is exactly on the edge.
    for (const seat of engine.allSeats) {
      const current = engine.fitGroup(seat, 1)
      if (!current) continue
      const places = engine.compareList(current, 1)
      const reach = engine.sharedReach(places)
      expect(reach).toBeLessThanOrEqual(1.0000001)
      expect(reach).toBeCloseTo(Math.min(1, Math.max(...places.map(reachOf))))
      const focals = places.map((place) => {
        const { project, focal } = shot(width, height, { ...place, reach, level: STAGE_CENTRED })
        for (const x of [-11, 11]) {
          for (const y of [0, -10]) {
            const at = project([x, y, 1.5])[0]
            if (at < -0.5 || at > width + 0.5) missing.push(`${seat.id}, ${place.key}: ${at}`)
          }
        }
        return focal
      })
      expect(new Set(focals).size).toBe(1)
    }
    expect(missing).toEqual([])
    expect(sharedReach([0.4, 5])).toBeCloseTo(1)
  })
})
