// @vitest-environment node
// The selectors offer exactly the places that groupAt accepts.
import { describe, expect, it } from 'vitest'

import { createVenueEngine } from '..'
import { geometry } from './oracle'

const engine = createVenueEngine(geometry)
const { sections, pit } = engine.geometry
const SIZES = [1, 2, 3, 4, 5, 6, 7, 8]

describe('selector options', () => {
  it('lists every section with its prices, then the standing area', () => {
    const options = engine.sectionOptions()
    expect(options.map(({ id }) => id)).toEqual([...sections.map(({ id }) => id), 'P'])
    const byId = Object.fromEntries(options.map((option) => [option.id, option]))
    expect(byId.D).toMatchObject({ price: 2450, restrictedPrice: 1950, soldOut: false })
    expect(byId.H).toMatchObject({ price: 1950, restrictedPrice: null })
    expect(byId.B).toMatchObject({ restrictedPrice: null, soldOut: true })
    expect(byId.P).toMatchObject({ name: pit.name, price: 1650, restrictedPrice: null })
  })

  it.each(SIZES)('offers the groups of groupAt in every row, for %i', (size) => {
    const wrong: string[] = []
    for (const section of sections) {
      const withRoom: number[] = []
      section.rows.forEach((row, r) => {
        const expected = row.seats.flatMap(({ index }) => {
          const found = engine.groupAt(section, r, index, size, true)
          return found && !section.soldOut ? [found.key] : []
        })
        const actual = engine.rowGroups(section, r, size).map(({ key }) => key)
        if (actual.join() !== expected.join()) wrong.push(`${section.id}${row.row}`)
        if (expected.length) withRoom.push(r)
      })
      const rows = engine.rowsWithRoom(section, size).map(({ rowIndex }) => rowIndex)
      if (rows.join() !== withRoom.join()) wrong.push(section.id)
    }
    expect(wrong).toEqual([])
  })

  it.each(SIZES)('reaches every row with room from the start of its section, for %i', (size) => {
    const wrong: string[] = []
    for (const section of sections) {
      const rows = engine.rowsWithRoom(section, size)
      const start = engine.placeInSection(section, size)
      // A start wherever there is room, so that Sıra and Koltuk can go on from it.
      if (!start) {
        if (rows.length) wrong.push(section.id)
        continue
      }
      if (start.section !== section || start.accessible) wrong.push(start.key)
      for (const { row, rowIndex, accessibleOnly } of rows) {
        const place = engine.placeInRow(start, rowIndex)
        if (place?.rowIndex !== rowIndex || place.accessible !== accessibleOnly) {
          wrong.push(`${section.id}${row.row}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it('lands where ↑ and ↓ land when those reach the row', () => {
    const wrong = engine.allGroups(3).flatMap((start) =>
      ([-1, 1] as const).filter((direction) => {
        const step = engine.stepRow(start, direction)
        return step && engine.placeInRow(start, step.rowIndex)?.key !== step.key
      }),
    )
    expect(wrong).toEqual([])
  })

  it('keeps wheelchair seats in the list, and out of the way', () => {
    const { H } = engine.sectionsById
    const accessible = engine.rowGroups(H!, 0, 1).filter((group) => group.accessible)
    expect(accessible.map(({ key }) => key)).toEqual(['H11-1x1', 'H11-3x1', 'H11-4x1'])
    // At the left end, right over the wheelchair seats.
    const above = engine.groupAt(H!, 1, 3, 1)!
    expect(engine.placeInRow(above, 0)).toMatchObject({ rowIndex: 0, accessible: false })
    expect(engine.rowsWithRoom(engine.sectionsById.E!, 4)[0]).toMatchObject({
      rowIndex: 0,
      accessibleOnly: true,
    })
  })
})
