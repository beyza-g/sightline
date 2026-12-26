// What keeps a frame of the seat view cheap. How it looks is covered by the visual tests.
import { describe, expect, it, vi } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createNoise, createNoiseField } from '../render/noise'
import { createShot } from '../render/shot'
import { drawLines } from '../render/viewLines'
import type { VenueGeometry } from '../types'
import { createVenue } from '../venue'

const venue = createVenue(geometryJson as unknown as VenueGeometry)
const CAMERA = { x: 6, y: 20, eye: 3.4 }

/** A context that only counts its calls. */
function createContext() {
  const context = {
    beginPath: vi.fn<() => void>(),
    moveTo: vi.fn<() => void>(),
    lineTo: vi.fn<() => void>(),
    stroke: vi.fn<() => void>(),
  }
  const ctx = context as unknown as CanvasRenderingContext2D
  return { context, shot: createShot(ctx, 1300, 1000, CAMERA) }
}

describe('the outline drawing', () => {
  it('draws every edge, with one blurred stroke for several of them', () => {
    const { context, shot } = createContext()
    drawLines(shot, venue.geometry, 1, null)
    const { towers, screens } = venue.geometry
    const boxes = towers.length + 4 // and the stage, the roof, two of the sound desk
    expect(context.lineTo).toHaveBeenCalledTimes(boxes * 12 + 3 + screens.length * 4)
    expect(context.stroke).toHaveBeenCalledTimes(boxes * 3 + 2 + screens.length * 2)
  })
})

describe('the noise of the LED wall', () => {
  it('is the same for a whole picture as for each of its points', () => {
    const point = createNoise(41)
    const xs = Float64Array.from({ length: 96 }, (_, i) => i / 27 - 0.4)
    const ys = Float64Array.from({ length: 37 }, (_, i) => i / 27 + 30.2)
    const field = new Float64Array(xs.length * ys.length)
    createNoiseField(41)(xs, ys, field)
    const expected = [...ys].flatMap((y) => [...xs].map((x) => point(x, y)))
    expect([...field]).toEqual(expected)
  })
})
