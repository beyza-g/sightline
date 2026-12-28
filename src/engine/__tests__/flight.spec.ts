// The way of the first flight. How it is played is in seatView.spec.ts.
import { describe, expect, it } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { flightCamera } from '../flight'
import { DEG, lerp } from '../math'
import type { VenueGeometry } from '../types'
import { createVenue } from '../venue'

const { geometry, allSeats } = createVenue(geometryJson as unknown as VenueGeometry)
const standing = [
  { x: 0, y: 5, eye: 1.62 },
  { x: -10, y: 4, eye: 1.62 },
  { x: 0, y: 13.5, eye: 1.62 },
]
const places = [...allSeats, ...standing].map(({ x, y, eye }) => ({ x, y, eye }))
const steps = Array.from({ length: 41 }, (_, i) => i / 40)
type Point = (typeof places)[number]

const distance = ({ x, y }: Point) => Math.hypot(x, y + 2.5)
/** How far down the camera looks at the singer, in degrees. */
const lookDown = (at: Point) => Math.atan2(at.eye - 4.3, distance(at)) * DEG

/** The highest seat under a point, or 0 on open ground. */
function terraceAt({ x, y }: Point) {
  const radius = Math.hypot(x, y)
  const angle = Math.atan2(x, y) * DEG
  let top = 0
  for (const { shape, angle: arc, rows, bounds } of geometry.sections) {
    if (shape === 'rect') {
      const inside = x > bounds.x0 && x < bounds.x1 && y > bounds.y0 && y < bounds.y1
      // Its rows go up away from the stage.
      const rise = (Math.abs(x) - 20.8) / (25.9 - 20.8)
      if (inside) top = Math.max(top, lerp(rows[0]!.z, rows[rows.length - 1]!.z, rise))
    } else if (angle >= arc![0] && angle <= arc![1]) {
      for (const row of rows) if (Math.abs(row.radius! - radius) < 0.5) top = Math.max(top, row.z)
    }
  }
  return top
}

describe.each(['desktop', 'phone'] as const)('the flight to a seat on a %s', (start) => {
  it('ends exactly at the place', () => {
    expect(places.map((place) => flightCamera(place, start, 1))).toEqual(places)
  })

  it('starts high and far back', () => {
    const starts = places.map((place) => flightCamera(place, start, 0))
    expect(Math.min(...starts.map((at) => at.eye))).toBeGreaterThan(15)
    expect(Math.min(...starts.map(distance))).toBeGreaterThan(40)
  })

  it('never looks steeply down on the stage', () => {
    const all = places.flatMap((place) => steps.map((k) => lookDown(flightCamera(place, start, k))))
    expect(all.reduce((a, b) => Math.max(a, b))).toBeLessThan(22)
  })

  it('only comes closer and lower', () => {
    const wrong = places.filter((place) => {
      const way = steps.map((k) => flightCamera(place, start, k))
      return way.some(
        (at, i) => i && (at.eye > way[i - 1]!.eye || distance(at) > distance(way[i - 1]!)),
      )
    })
    expect(wrong).toEqual([])
  })

  it('stays over the seats and the sound desk on the way', () => {
    const { x: deskX, y: deskY } = geometry.desk
    const low = places.filter((place) =>
      steps.some((k) => {
        const at = flightCamera(place, start, k)
        if (Math.hypot(at.x - place.x, at.y - place.y) < 1) return false // at the place itself
        const overDesk = at.x > deskX[0] && at.x < deskX[1] && at.y > deskY[0] && at.y < deskY[1]
        return at.eye < terraceAt(at) + 1 || (overDesk && at.eye < 3.2)
      }),
    )
    expect(low).toEqual([])
  })
})
