// The stage beams stand in one row, which the side sections see edge-on.
import { describe, expect, it } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createShot } from '../render/shot'
import { rowStrength } from '../render/viewStage'
import type { VenueGeometry } from '../types'
import { createVenue } from '../venue'

const { allSeats } = createVenue(geometryJson as unknown as VenueGeometry)
const strengthAt = (seat: (typeof allSeats)[number]) =>
  rowStrength(createShot({} as CanvasRenderingContext2D, 800, 560, seat).rightX)

describe('the strength of the stage beams', () => {
  it('is low at every seat of the side sections, so ten beams do not add up to white', () => {
    const side = allSeats.filter((seat) => seat.sectionRef.shape === 'rect')
    expect(side.length).toBeGreaterThan(0)
    expect(side.filter((seat) => strengthAt(seat) > 0.3).map((seat) => seat.id)).toEqual([])
  })

  it('is full at every other seat', () => {
    const others = allSeats.filter((seat) => seat.sectionRef.shape !== 'rect')
    expect(others.filter((seat) => strengthAt(seat) < 1).map((seat) => seat.id)).toEqual([])
  })

  it('is the same from the left and the right, and never jumps', () => {
    let last = rowStrength(0)
    for (let x = 0; x <= 1; x += 0.01) {
      expect(rowStrength(-x)).toBe(rowStrength(x))
      expect(rowStrength(x) - last).toBeLessThan(0.06)
      last = rowStrength(x)
    }
  })
})
