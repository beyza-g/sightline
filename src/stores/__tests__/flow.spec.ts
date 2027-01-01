// The state model of spec §3 and the edge cases of §7 that live in the store.
import { createPinia, setActivePinia } from 'pinia'
import { isProxy } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import { useFlowStore } from '../flow'
import { useUiStore } from '../ui'

beforeEach(() => setActivePinia(createPinia()))

const place = (id: string, size: number) => {
  const engine = useEngine()
  return engine.fitGroup(
    engine.allSeats.find((s) => s.id === id)!,
    size,
  )!
}

describe('useFlowStore', () => {
  it('starts with two people, not asked, nothing chosen', () => {
    const flow = useFlowStore()
    expect(flow).toMatchObject({ size: 2, asked: false, sectionId: null, selection: null })
  })

  it('has one flight for each page load, and none after a reload with a seat', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.pick(place('D7-4', 3))
    const saved = flow.snapshot()
    expect(flow.takeFlight()).toBe(true)
    expect(flow.takeFlight()).toBe(false)
    flow.reset()
    expect(flow.takeFlight()).toBe(false)

    setActivePinia(createPinia())
    const reloaded = useFlowStore()
    reloaded.restore(saved)
    expect(reloaded.takeFlight()).toBe(false)

    setActivePinia(createPinia())
    const withoutSeat = useFlowStore()
    withoutSeat.restore({ ...saved, place: null })
    expect(withoutSeat.takeFlight()).toBe(true)
  })

  it('keeps engine objects raw', () => {
    const flow = useFlowStore()
    const group = place('D7-4', 3)
    flow.pick(group)
    flow.compare = [group]
    expect(flow.selection).toBe(group)
    expect(isProxy(flow.selection)).toBe(false)
    expect(isProxy(flow.selection!.section)).toBe(false)
    expect(isProxy(flow.compare[0])).toBe(false)
  })

  it('pick opens the section and closes the overlays', () => {
    const flow = useFlowStore()
    flow.suggestions = true
    flow.compare = []
    flow.pick(place('D7-4', 3))
    expect(flow).toMatchObject({ sectionId: 'D', suggestions: false, compare: null })
  })

  it('reports the chips that differ from the last seat', () => {
    const flow = useFlowStore()
    flow.pick(place('D7-4', 3))
    expect(flow.changed).toEqual([])
    flow.pick(place('F11-4', 3))
    expect(flow.changed).toEqual(['angle', 'sight'])
  })

  it('setSize refits around the middle seat', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.pick(place('D7-4', 3))
    flow.setSize(2)
    expect(flow.selection).toMatchObject({ size: 2, row: { row: 7 } })
    expect(flow.selection!.seats.map((s) => s.id)).toContain('D7-4')
    expect(flow.message!.text).toBe(`2 kişilik yerin: ${useEngine().placeLabel(flow.selection!)}`)
    expect(flow.asked).toBe(true)
  })

  it('setSize moves the group and says where when it no longer fits', () => {
    const engine = useEngine()
    const flow = useFlowStore()
    // Any pair whose middle seat has no room for eight.
    const pair = engine
      .allGroups(2)
      .find((g) => !engine.fitGroup(g.seats[0]!, 8) && g.section.id === 'D')!
    flow.pick(pair)
    flow.setSize(8)
    const moved = flow.selection!
    expect(moved.size).toBe(8)
    expect(moved.key).toBe(engine.nearestGroup(pair, 8, pair.section)!.key)
    expect(flow.message!.text).toBe(
      `8 koltuk burada yan yana sığmadı, en yakın yere taşıdık: ${engine.placeLabel(moved)}`,
    )
  })

  it.each([
    ['refits', 2],
    ['moves', 8],
  ])('setSize %s without a message while the suggestions are open', (_name, size) => {
    const engine = useEngine()
    const flow = useFlowStore()
    flow.setSize(3)
    const group = engine
      .allGroups(3)
      .find((g) => !engine.fitGroup(g.seats[1]!, 8) && g.section.id === 'D')!
    flow.pick(group)
    flow.suggestions = true
    flow.setSize(size)
    expect(flow.selection!.size).toBe(size)
    expect(flow.suggestions).toBe(true)
    expect(flow.message).toBeNull()

    flow.suggestions = false
    flow.setSize(size - 1)
    expect(flow.message).not.toBeNull()
  })

  it('setSize keeps a standing point and stays within 1 to 8', () => {
    const flow = useFlowStore()
    flow.pick(useEngine().standingGroup(2, 0, 5))
    flow.setSize(20)
    expect(flow.size).toBe(8)
    expect(flow.selection).toMatchObject({ pit: true, size: 8, x: 0, y: 5 })
    flow.setSize(0)
    expect(flow.size).toBe(1)
  })

  it('move steps the group, and stays where a step is disabled', () => {
    const flow = useFlowStore()
    const engine = useEngine()
    const start = place('D7-4', 3)
    flow.pick(start)
    flow.move('forward')
    expect(flow.selection!.key).toBe(engine.moveGroup(start, 'forward')!.key)
    let steps = 0
    while (engine.moveGroup(flow.selection!, 'forward') && steps++ < 40) flow.move('forward')
    const last = flow.selection
    flow.move('forward')
    expect(flow.selection).toBe(last)
  })

  it('openSection asks for a point in the standing area', () => {
    const flow = useFlowStore()
    useUiStore().width = 390
    flow.openSection('P')
    expect(flow.sectionId).toBe('P')
    expect(flow.message!.text).toContain('dokun')
    flow.openSection(null)
    expect(flow.sectionId).toBeNull()
    expect(flow.message).toBeNull()
  })

  it('chooseSection places the group, and keeps a seat that is already there', () => {
    const flow = useFlowStore()
    flow.chooseSection('H')
    expect(flow).toMatchObject({ sectionId: 'H', selection: { section: { id: 'H' }, size: 2 } })
    const group = place('D7-4', 2)
    flow.pick(group)
    flow.closeLayer()
    flow.chooseSection('D')
    expect(flow).toMatchObject({ sectionId: 'D' })
    expect(flow.selection).toBe(group)
    flow.chooseSection('P')
    expect(flow.sectionId).toBe('P')
    expect(flow.message!.text).toContain('duracağın noktaya')
  })

  it('chooseSection offers a place elsewhere when the group does not fit', () => {
    const flow = useFlowStore()
    flow.setSize(7)
    flow.chooseSection('D')
    expect(flow).toMatchObject({ sectionId: 'D', selection: null })
    expect(flow.message!.text).toContain('Burada 7 koltuk yan yana kalmadı')
    expect(flow.message!.group!.section.id).not.toBe('D')
  })

  it('setSize never clears a selection', () => {
    const engine = useEngine()
    for (const start of engine.allGroups(2)) {
      setActivePinia(createPinia())
      const flow = useFlowStore()
      flow.pick(start)
      for (const size of [8, 1, 5]) {
        flow.setSize(size)
        expect(flow.selection?.size).toBe(size)
        expect(flow.message!.text).toContain(engine.placeLabel(flow.selection!))
      }
    }
  })

  it('zooming out keeps the selection, and only closeSelection or reset clears it', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.chooseSection('D')
    const place = flow.selection!
    flow.openSection(null)
    expect(flow.selection).toBe(place)
    flow.chooseSection('D') // back to the seat, and not to the middle of the block
    flow.closeLayer()
    expect(flow.sectionId).toBeNull()
    expect(flow.selection).toBe(place)
    flow.closeSelection()
    expect(flow.selection).toBeNull()
    expect(flow.sectionId).toBeNull()
  })

  it('a new size refits the place on the overview without opening its section', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.chooseSection('D')
    flow.openSection(null)
    flow.setSize(4)
    expect(flow.selection!.size).toBe(4)
    expect(flow.sectionId).toBeNull()
    expect(flow.message).not.toBeNull()
  })

  it('a new size refits a place elsewhere without leaving the open section', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.chooseSection('D')
    flow.openSection('C')
    flow.setSize(4)
    expect(flow.selection!.size).toBe(4)
    expect(flow.selection!.section.id).toBe('D')
    expect(flow.sectionId).toBe('C')
  })

  it('openSection enters a sold-out section and suggests the one opposite', () => {
    const flow = useFlowStore()
    flow.openSection('B')
    expect(flow.sectionId).toBe('B')
    expect(flow.message).toMatchObject({
      text: "B Blok tükendi. D Blok'ta yer var.",
      section: { id: 'D' },
    })
  })

  it('suggests another section when the group does not fit in the opposite one', () => {
    const flow = useFlowStore()
    flow.setSize(8)
    flow.openSection('B')
    const { section } = flow.message!
    expect(section!.id).not.toBe('D')
    expect(
      useEngine()
        .allGroups(8)
        .some((g) => g.section === section),
    ).toBe(true)
  })

  it('chooseSeat picks, or offers the nearest place and keeps the selection', () => {
    const engine = useEngine()
    const seat = (id: string) => engine.allSeats.find((s) => s.id === id)!
    const flow = useFlowStore()
    flow.setSize(3)
    flow.chooseSeat(seat('D7-4'))
    const chosen = flow.selection!
    expect(engine.placeLabel(chosen)).toBe('D Blok, sıra 7, koltuk 3–5')

    flow.chooseSeat(seat('D4-7'))
    expect(flow.selection).toBe(chosen)
    expect(flow.message!.text).toMatch(/En yakını|en yakını/)
    expect(engine.placeLabel(flow.message!.group!)).toBe('D Blok, sıra 6, koltuk 7–9')

    flow.chooseSeat(engine.sectionsById.B!.rows[0]!.seats[0]!)
    expect(flow.selection).toBe(chosen)
    expect(flow.message!.text).toContain('B Blok tükendi')
  })

  it('closeLayer closes one layer at a time', () => {
    const flow = useFlowStore()
    flow.pick(place('D7-4', 3))
    flow.suggestions = true
    flow.compare = []
    flow.closeLayer()
    expect(flow).toMatchObject({ compare: null, suggestions: true, sectionId: 'D' })
    flow.closeLayer()
    expect(flow).toMatchObject({ suggestions: false, sectionId: 'D' })
    flow.closeLayer()
    expect(flow.sectionId).toBeNull()
    expect(flow.selection).not.toBeNull()
  })

  it('a block chosen by name closes the suggestions, a new size does not', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.suggestions = true
    flow.setSize(5)
    expect(flow.suggestions).toBe(true)
    flow.chooseSection('D')
    expect(flow).toMatchObject({ suggestions: false, sectionId: 'D' })
    // Also the block of the current place, and the standing area, where only a tap picks a place.
    for (const id of ['D', 'P']) {
      flow.suggestions = true
      flow.chooseSection(id)
      expect(flow).toMatchObject({ suggestions: false, sectionId: id })
    }
  })

  it('reset keeps only "lines"', () => {
    const flow = useFlowStore()
    flow.setSize(5)
    flow.pick(place('D7-4', 3))
    Object.assign(flow, { lines: true, details: true, sheet: 'full', suggestions: true })
    flow.reset()
    expect(flow).toMatchObject({
      size: 2,
      asked: false,
      sectionId: null,
      selection: null,
      lines: true,
      details: false,
      sheet: 'half',
      suggestions: false,
      compare: null,
      message: null,
      changed: [],
    })
  })
})

describe('seat panel and compare', () => {
  it('openCompare puts the current place first, and closeSelection clears it', () => {
    const flow = useFlowStore()
    flow.setSize(3)
    flow.pick(place('D7-4', 3))
    flow.openCompare()
    expect(flow.compare).toHaveLength(3)
    expect(flow.compare![0]).toBe(flow.selection)
    expect(isProxy(flow.compare![1])).toBe(false)
    flow.compare = null
    flow.closeSelection()
    expect(flow).toMatchObject({ selection: null, changed: [], sectionId: 'D' })
  })
})
