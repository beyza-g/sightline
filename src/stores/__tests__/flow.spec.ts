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
    expect(flow.message).toBeNull()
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

  it('openSection does not open a sold-out section', () => {
    const flow = useFlowStore()
    flow.openSection('B')
    expect(flow.sectionId).toBeNull()
    expect(flow.message!.text).toBe('B Blok tükendi. Yanındaki bloklarda yer var.')
  })

  it('reset keeps only "lines"', () => {
    const flow = useFlowStore()
    flow.setSize(5)
    flow.pick(place('D7-4', 3))
    Object.assign(flow, { lines: true, details: true, suggestions: true })
    flow.reset()
    expect(flow).toMatchObject({
      size: 2,
      asked: false,
      sectionId: null,
      selection: null,
      lines: true,
      details: false,
      suggestions: false,
      compare: null,
      message: null,
      changed: [],
    })
  })
})
