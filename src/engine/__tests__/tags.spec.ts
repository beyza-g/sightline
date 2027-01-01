// @vitest-environment node
// The labels of the suggestions on the map: apart from each other, the stage and the places.
import { describe, expect, it } from 'vitest'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type SeatGroup, type VenueGeometry } from '..'
import { coneEnds } from '../render/plan'
import { lineEnd, placeNearTags, placeTags, TAG_GAP, TAG_HEIGHT } from '../tags'

const engine = createVenueEngine(geometryJson as unknown as VenueGeometry)

/** The flat map of a phone, 198 px high, close to the camera of MapView. */
function layout(width: number, size: number) {
  const [left, top, height] = [width / 2, 56, 198]
  const metre = Math.min((width * 0.99) / 69.5, (height * 0.98) / 53.4)
  const project = (x: number, y: number) => ({
    x: left + x * metre,
    y: top + height / 2 + (y - 12.5) * metre,
  })
  const spots = engine.recommend(size).map(({ group }) => ({
    ...project(group.x, group.y),
    width: 48 + 8 * group.section.name.length,
  }))
  const half = Math.min(width / 2 - 10, 35 * metre + 36)
  const box = { left: left - half, right: left + half, top, bottom: top + height - 4 }
  const [a, b] = [project(-11, -10), project(11, 0)]
  const stage = { left: a.x, right: b.x, top: a.y, bottom: b.y }
  return { spots, box, stage, tags: placeTags(spots, box, stage) }
}

describe.each([320, 375, 390])('labels on a map %i px wide', (width) => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('for %i', (size) => {
    const { spots, box, stage, tags } = layout(width, size)
    expect(tags).toHaveLength(3)
    tags.forEach((tag, i) => {
      const [top, bottom] = [tag.y - TAG_HEIGHT / 2, tag.y + TAG_HEIGHT / 2]
      expect(tag.x).toBeGreaterThanOrEqual(box.left)
      expect(tag.x + tag.width).toBeLessThanOrEqual(box.right)
      expect(top).toBeGreaterThanOrEqual(box.top)
      expect(bottom).toBeLessThanOrEqual(box.bottom)

      const overStage =
        tag.x < stage.right &&
        tag.x + tag.width > stage.left &&
        top < stage.bottom &&
        bottom > stage.top
      expect(overStage).toBe(false)
      for (const { x, y } of spots) {
        expect(x > tag.x && x < tag.x + tag.width && y > top && y < bottom).toBe(false)
      }
      for (const other of tags.slice(i + 1)) {
        const beside = tag.x + tag.width < other.x || other.x + other.width < tag.x
        expect(beside || Math.abs(tag.y - other.y) >= TAG_GAP).toBe(true)
      }
    })
  })
})

/** The map beside the panel at 1440×800 and 1280×720, seen from straight above. */
describe.each([
  [920, 703],
  [760, 623],
  [480, 594],
])('labels beside their places, %i×%i', (width, height) => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('for %i', (size) => {
    const metre = Math.min((width * 0.93) / 72, (height - 96) / 50)
    const project = (x: number, y: number) => ({
      x: width / 2 + x * metre,
      y: 76 + (height - 96) / 2 + (y - 12.5) * metre * 0.84,
    })
    const groups = engine.recommend(size).map(({ group }) => group as SeatGroup)
    const spots = groups.map((group) => ({
      ...project(group.x, group.y),
      width: 48 + 8 * group.section.name.length,
    }))
    const seats = groups.flatMap(({ section }) => section.rows.flatMap((row) => row.seats))
    const keep = [
      ...seats.map((seat) => project(seat.x, seat.y)),
      ...groups.flatMap((group) => coneEnds(group).map(([x, y]) => project(x, y))),
    ]
    const box = { left: 16, right: width - 16, top: 76, bottom: height - 20 }
    const [a, b] = [project(-18, -10), project(18, 0)]
    const tags = placeNearTags(spots, box, { left: a.x, right: b.x, top: a.y, bottom: b.y }, keep)

    expect(tags).toHaveLength(3)
    tags.forEach((tag, i) => {
      const [top, bottom] = [tag.y - TAG_HEIGHT / 2, tag.y + TAG_HEIGHT / 2]
      const isInside = ({ x, y }: { x: number; y: number }) =>
        x > tag.x && x < tag.x + tag.width && y > top && y < bottom
      expect(tag.x).toBeGreaterThanOrEqual(box.left)
      expect(tag.x + tag.width).toBeLessThanOrEqual(box.right)
      expect(top).toBeGreaterThanOrEqual(box.top)
      expect(bottom).toBeLessThanOrEqual(box.bottom)
      expect([...keep, ...spots].filter(isInside)).toEqual([])
      const end = lineEnd(tag, spots[i]!)
      expect(Math.hypot(end.x - spots[i]!.x, end.y - spots[i]!.y)).toBeLessThan(200)
      for (const other of tags.slice(i + 1)) {
        const beside = tag.x + tag.width < other.x || other.x + other.width < tag.x
        expect(beside || Math.abs(tag.y - other.y) >= TAG_GAP).toBe(true)
      }
    })
  })
})
