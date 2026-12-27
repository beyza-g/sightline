import { createPinia, setActivePinia } from 'pinia'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import { useFlowStore } from '../flow'
import { keepFlow } from '../keepFlow'

/** A page load: a new app and a new store, with the storage of the tab. */
function load() {
  const pinia = createPinia().use(keepFlow)
  createApp({}).use(pinia) // plugins wait for an app
  setActivePinia(pinia)
  return useFlowStore()
}

beforeEach(() => sessionStorage.clear())

describe('keepFlow', () => {
  it('starts empty, and keeps size, section and seats over a reload', () => {
    const flow = load()
    expect(flow).toMatchObject({ size: 2, asked: false, selection: null })
    const engine = useEngine()
    flow.setSize(3)
    flow.pick(
      engine.fitGroup(
        engine.allSeats.find((s) => s.id === 'D7-4')!,
        3,
      )!,
    )

    const next = load()
    expect(next).not.toBe(flow)
    expect(next).toMatchObject({ size: 3, asked: true, sectionId: 'D', message: null })
    expect(next.selection).toMatchObject({ key: flow.selection!.key, total: flow.selection!.total })
  })

  it('keeps every kind of group exactly, accessible seats too', () => {
    const engine = useEngine()
    const accessible = engine.allSeats.find((s) => s.state === 'accessible')!
    const groups = [
      ...engine.allGroups(2).slice(0, 20),
      ...engine.allGroups(8).slice(0, 5),
      engine.fitGroup(accessible, 1)!,
      engine.standingGroup(4, 1.4, 5.25),
    ]
    for (const group of groups) {
      const flow = load()
      flow.reset()
      flow.setSize(group.size)
      flow.pick(group)
      const { selection } = load()
      expect(selection).toMatchObject({ key: group.key, x: group.x, y: group.y })
    }
  })

  it('keeps the height of the seat sheet, and starts at half without a known one', () => {
    const flow = load()
    expect(flow.sheet).toBe('half')
    flow.setSize(2)
    flow.sheet = 'small'
    expect(load().sheet).toBe('small')

    const saved = JSON.parse(sessionStorage.getItem('sightline-flow')!)
    sessionStorage.setItem('sightline-flow', JSON.stringify({ ...saved, sheet: 'huge' }))
    expect(load()).toMatchObject({ asked: true, sheet: 'half' })
  })

  it('forgets the choice after "Baştan başla"', () => {
    const flow = load()
    flow.setSize(3)
    flow.pick(useEngine().standingGroup(3, 0, 5))
    flow.reset()
    expect(load()).toMatchObject({ size: 2, asked: false, sectionId: null, selection: null })
  })

  it.each([
    'not json',
    'null',
    '{"asked":true,"size":99}',
    '{"asked":true,"size":2,"sectionId":"Z","place":{"seat":"Z1-1"}}',
  ])('survives a broken store: %s', (saved) => {
    sessionStorage.setItem('sightline-flow', saved)
    expect(load()).toMatchObject({ size: 2, sectionId: null, selection: null })
  })
})
