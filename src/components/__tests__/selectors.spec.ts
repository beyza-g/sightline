// The lists of the mobile top bar: keyboard, focus and what they offer.
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import type { Group, SeatGroup } from '@/engine'
import { useUiStore } from '@/stores/ui'
import PeopleMenu from '../PeopleMenu.vue'
import SeatSelectors from '../SeatSelectors.vue'
import SelectMenu from '../SelectMenu.vue'

let wrapper: VueWrapper
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
})

const focused = () => document.activeElement as HTMLElement
const label = () => focused().querySelector('span')?.textContent
const press = (key: string) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  focused().dispatchEvent(event)
  return event
}
const expanded = () => wrapper.get('button').attributes('aria-expanded')

describe('SelectMenu', () => {
  const names = ['A Blok', 'B Blok', 'C Blok', 'I Blok', 'Sol Yan', 'Sağ Yan', 'Sıra 1', 'Sıra 12']
  const options = names.map((name) => ({ value: name, label: name, disabled: name === 'B Blok' }))

  async function openMenu(current: string | null = null) {
    wrapper = mount(SelectMenu<string>, {
      props: { name: 'Blok', text: current ?? 'Blok', options, current },
      attachTo: document.body,
    })
    wrapper.get('button').element.focus()
    await wrapper.get('button').trigger('click')
    await nextTick()
  }

  it('opens on the current option, or on the first', async () => {
    await openMenu('C Blok')
    expect(expanded()).toBe('true')
    expect(label()).toBe('C Blok')
    expect(focused().getAttribute('aria-selected')).toBe('true')
    wrapper.unmount()
    await openMenu()
    expect(label()).toBe('A Blok')
  })

  it('opens with an arrow key too', async () => {
    await openMenu()
    press('Escape')
    await nextTick()
    press('ArrowDown')
    await nextTick()
    expect(label()).toBe('A Blok')
  })

  it('moves with the arrow keys, Home and End, and stops at the ends', async () => {
    await openMenu()
    press('ArrowUp')
    expect(label()).toBe('A Blok')
    press('ArrowDown')
    expect(label()).toBe('B Blok')
    press('End')
    expect(label()).toBe('Sıra 12')
    press('ArrowDown')
    expect(label()).toBe('Sıra 12')
    press('Home')
    expect(label()).toBe('A Blok')
  })

  it('finds an option by typing', async () => {
    vi.useFakeTimers()
    await openMenu()
    const type = (keys: string) => {
      vi.advanceTimersByTime(1000)
      for (const key of keys) press(key)
      return label()
    }
    expect(type('c')).toBe('C Blok')
    expect(type('i')).toBe('I Blok')
    expect(type('a')).toBe('A Blok')
    expect(type('ı')).toBe('I Blok')
    expect(type('s')).toBe('Sol Yan')
    expect(type('s')).toBe('Sağ Yan')
    expect(type('sol')).toBe('Sol Yan')
    expect(type('12')).toBe('Sıra 12')
    expect(type('1')).toBe('Sıra 1')
    expect(type('x')).toBe('Sıra 1')
  })

  it('Esc closes only the menu and gives the focus back', async () => {
    const layer = vi.fn<(e: KeyboardEvent) => void>()
    window.addEventListener('keydown', layer)
    await openMenu()
    press('Escape')
    await nextTick()
    expect(expanded()).toBe('false')
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    expect(focused()).toBe(wrapper.get('button').element)
    expect(layer).not.toHaveBeenCalled()
    press('Escape') // the next one is for the layer
    expect(layer).toHaveBeenCalledOnce()
    window.removeEventListener('keydown', layer)
  })

  it.each(['Enter', ' '])('chooses with "%s" and gives the focus back', async (key) => {
    await openMenu()
    press('End')
    expect(press(key).defaultPrevented).toBe(true)
    await nextTick()
    expect(wrapper.emitted('choose')).toEqual([['Sıra 12']])
    expect(expanded()).toBe('false')
    expect(focused()).toBe(wrapper.get('button').element)
  })

  it('does not choose a disabled option', async () => {
    await openMenu()
    press('ArrowDown')
    expect(focused().getAttribute('aria-disabled')).toBe('true')
    press('Enter')
    await wrapper.findAll('[role=option]')[1]!.trigger('click')
    expect(wrapper.emitted('choose')).toBeUndefined()
    expect(expanded()).toBe('true')
  })

  it('closes on a press outside and on Tab', async () => {
    await openMenu()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(expanded()).toBe('false')
    await wrapper.get('button').trigger('click')
    await nextTick()
    expect(press('Tab').defaultPrevented).toBe(false)
    await nextTick()
    expect(expanded()).toBe('false')
    expect(focused()).toBe(wrapper.get('button').element)
  })
})

describe('the selectors', () => {
  const engine = useEngine()
  beforeEach(() => (useUiStore().width = 390))
  const seat = (id: string) => engine.allSeats.find((s) => s.id === id)!

  function mountFor(place: Group | null, sectionId = place?.section.id ?? null) {
    wrapper = mount(SeatSelectors, {
      props: { sectionId, place, size: place?.size ?? 2 },
      attachTo: document.body,
    })
  }
  const buttons = () => wrapper.findAll('.trigger').map((button) => button.text())
  async function openList(index: number) {
    await wrapper.findAll('.trigger')[index]!.trigger('click')
    return wrapper.findAll('[role=option]').map((option) => option.text())
  }

  it('show only Blok without a seat and in the standing area', () => {
    mountFor(null)
    expect(buttons()).toEqual(['Blok'])
    wrapper.unmount()
    mountFor(null, 'D')
    expect(buttons()).toEqual(['D Blok'])
    wrapper.unmount()
    mountFor(engine.standingGroup(2, 0, 5))
    expect(buttons()).toEqual(['Ayakta alan'])
  })

  it('name the selected place, and list prices and the sold-out section', async () => {
    mountFor(engine.fitGroup(seat('D7-4'), 3))
    expect(buttons()).toEqual(['D Blok', 'Sıra 7', '3–5'])
    const sections = await openList(0)
    expect(sections).toHaveLength(14)
    expect(sections[1]).toMatch(/^B Blok\s*Tükendi$/)
    expect(sections[3]).toMatch(/^D Blok\s*2\.450 ₺\s*Kısıtlı 1\.950 ₺'den$/)
    expect(wrapper.findAll('[role=option]')[1]!.attributes('aria-disabled')).toBe('true')
  })

  it('list wheelchair seats by name', async () => {
    mountFor(engine.rowGroups(engine.sectionsById.H!, 0, 1).at(-1)!)
    const seats = await openList(2)
    expect(seats.filter((text) => text.includes('Tekerlekli sandalye'))).toHaveLength(3)
  })

  it('a chosen row and seat are picked as groups', async () => {
    const start = engine.fitGroup(seat('D7-4'), 3)!
    mountFor(start)
    await openList(1)
    const row = wrapper.findAll('[role=option]').find((option) => option.text() === 'Sıra 6')!
    await row.trigger('click')
    expect((wrapper.emitted('pick')![0] as [Group])[0].key).toBe(engine.stepRow(start, -1)!.key)
  })

  it('keep row and seat on the desktop, off until they can be used', async () => {
    useUiStore().width = 1440
    mountFor(null)
    const off = () => wrapper.findAll('.trigger').map((b) => b.attributes('aria-disabled'))
    expect(buttons()).toEqual(['Blok', 'Sıra', 'Koltuk'])
    expect(off()).toEqual([undefined, 'true', 'true'])
    expect(await openList(1)).toEqual([])
    wrapper.unmount()
    mountFor(null, 'P')
    expect(off()).toEqual([undefined, 'true', 'true'])
    wrapper.unmount()

    // An open section without a seat: a row puts the group in its middle.
    mountFor(null, 'D')
    expect(off()).toEqual([undefined, undefined, 'true'])
    await openList(1)
    await wrapper.findAll('[role=option]')[6]!.trigger('click')
    const [group] = wrapper.emitted('pick')![0] as [Group]
    expect(group).toMatchObject({ section: { id: 'D' } })
    expect(group.key).toBe(
      engine.middleOfRow(engine.sectionsById.D!, (group as SeatGroup).rowIndex, 2)!.key,
    )
  })

  it('do not name a seat of another section', () => {
    useUiStore().width = 1440
    mountFor(engine.fitGroup(seat('D7-4'), 3), 'C')
    expect(buttons()).toEqual(['C Blok', 'Sıra', 'Koltuk'])
  })

  it('people go from 1 to 8', async () => {
    wrapper = mount(PeopleMenu, { props: { size: 2 }, attachTo: document.body })
    expect(wrapper.get('button').attributes('aria-label')).toBe('Kişi sayısı: 2 kişi')
    await wrapper.get('button').trigger('click')
    const options = wrapper.findAll('[role=option]')
    expect(options.map((option) => option.text())).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `${n} kişi`),
    )
    await options[4]!.trigger('click')
    expect(wrapper.emitted('change')).toEqual([[5]])
  })
})
