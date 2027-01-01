import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick, ref, useTemplateRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import { useFocusTrap } from '@/composables/useFocusTrap'
import AppButton from '../AppButton.vue'
import PlanInset from '../PlanInset.vue'
import CompareDifference from '../CompareDifference.vue'
import RatingChip from '../RatingChip.vue'
import TicketPass from '../TicketPass.vue'
import SeatViewCanvas from '../SeatViewCanvas.vue'
import ViewChips from '../ViewChips.vue'

const frames = new Set<number>()
let nextId = 0

beforeEach(() => {
  setActivePinia(createPinia())
  frames.clear()
  vi.stubGlobal('requestAnimationFrame', () => {
    frames.add(++nextId)
    return nextId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('shared components', () => {
  it('AppButton is a plain button, primary by default', () => {
    const button = mount(AppButton, { slots: { default: 'Yerini seç' } }).get('button')
    expect(button.attributes('type')).toBe('button')
    expect(button.classes()).toContain('primary')
  })

  it.each([
    ['Mükemmel', 3],
    ['İyi', 2],
    ['Kısıtlı', 1],
  ] as const)('RatingChip %s fills %i bars', (rating, bars) => {
    const wrapper = mount(RatingChip, { props: { rating } })
    expect(wrapper.text()).toBe(`${rating} görüş`)
    expect(wrapper.findAll('i.on')).toHaveLength(bars)
  })

  it('RatingChip can show its bars alone', () => {
    const wrapper = mount(RatingChip, { props: { rating: 'İyi', bare: true } })
    expect(wrapper.text()).toBe('')
    expect(wrapper.findAll('i.on')).toHaveLength(2)
  })

  it('CompareDifference has two lines, and says the own rating to a screen reader', () => {
    const wrapper = mount(CompareDifference, {
      props: { rating: 'Kısıtlı', lines: { view: 'Daha zayıf görüş', price: 'Aynı fiyat' } },
    })
    const lines = wrapper.findAll('li')
    expect(lines).toHaveLength(2)
    expect(lines[0]!.get('.sr-only').text()).toBe('Kısıtlı görüş,')
    expect(lines[0]!.text()).toContain('Daha zayıf görüş')
    expect(lines[0]!.findAll('i.on')).toHaveLength(1)
    expect(lines[1]!.text()).toBe('Aynı fiyat')
  })

  it.each([1, 2, 8])('TicketPass has the seats of %i as a range', (size) => {
    const { group } = useEngine().recommend(size)[0]!
    const wrapper = mount(TicketPass, { props: { place: group } })
    const { seats } = group
    const range = size > 1 ? `${seats[0]!.number}–${seats.at(-1)!.number}` : `${seats[0]!.number}`
    expect(wrapper.findAll('dt').map((e) => e.text())).toEqual(['Blok', 'Sıra', 'Koltuk'])
    expect(wrapper.findAll('dd').at(-1)!.text()).toBe(range)
    expect(wrapper.get('.stub').text()).toBe(`${size} kişi`)
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
  })

  it('TicketPass has no row and no seat for the standing area', () => {
    const wrapper = mount(TicketPass, { props: { place: useEngine().standingGroup(2, 0, 5) } })
    expect(wrapper.get('dl').text()).toBe('BlokAyakta')
  })

  it('ViewChips marks the warning and the changed chip', () => {
    const wrapper = mount(ViewChips, {
      props: {
        chips: [
          { key: 'distance', text: 'Orta mesafe' },
          { key: 'sight', text: 'Kule sahneyi kesiyor', warn: true },
        ],
        changed: ['distance'],
      },
    })
    const [distance, sight] = wrapper.findAll('li')
    expect(distance!.classes()).toEqual(['changed'])
    expect(sight!.classes()).toEqual(['warn'])
  })

  it.each([
    ['a press', () => new Event('pointerdown', { bubbles: true, cancelable: true })],
    ['a key', () => new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })],
    ['a click without a press', () => new MouseEvent('click', { bubbles: true, cancelable: true })],
  ])('SeatViewCanvas ends its flight on %s, which still does its own job', (_name, create) => {
    const engine = useEngine()
    const fly = vi.spyOn(engine.SeatView.prototype, 'fly')
    const skip = vi.spyOn(engine.SeatView.prototype, 'skip')
    const place = engine.standingGroup(2, 0, 5)
    const view = mount(SeatViewCanvas, { props: { place, flight: 'desktop' } })
    expect(fly).toHaveBeenCalledTimes(1)

    // The rest of the input that chose the seat.
    window.dispatchEvent(new MouseEvent('click', { detail: 1 }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }))
    expect(skip).not.toHaveBeenCalled()

    const button = document.body.appendChild(document.createElement('button'))
    const job = vi.fn<() => void>()
    const event = create()
    button.addEventListener(event.type, job)
    button.dispatchEvent(event)
    expect(skip).toHaveBeenCalledTimes(1)
    expect(job).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(false)
    button.remove()
    view.unmount()
  })

  it('SeatViewCanvas and PlanInset leave no frame behind', async () => {
    const engine = useEngine()
    frames.clear() // the one that waits for the first paint to load the pictures
    const from = engine.standingGroup(2, 0, 5)
    const to = engine.standingGroup(2, 1.4, 5)
    const view = mount(SeatViewCanvas, { props: { place: from, label: 'Ayakta' } })
    const plan = mount(PlanInset, { props: { place: from } })
    expect(view.get('canvas').attributes('aria-label')).toBe('Ayakta')
    await view.setProps({ place: to })
    await plan.setProps({ place: to })
    expect(frames.size).toBeGreaterThan(0)
    view.unmount()
    plan.unmount()
    expect(frames.size).toBe(0)
  })
})

describe('useFocusTrap', () => {
  const Dialog = defineComponent({
    props: { modal: { type: Boolean, default: true } },
    setup(props) {
      const open = ref(false)
      useFocusTrap(useTemplateRef('box'), undefined, () => props.modal)
      return { open }
    },
    template: `
      <button id="opener" @click="open = true">aç</button>
      <div v-if="open" ref="box" tabindex="-1">
        <button id="first">1</button><button id="last">2</button>
      </div>`,
  })

  const tab = (shiftKey = false) =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true }))
  const focused = () => document.activeElement?.id

  it('moves the focus in, keeps Tab inside and gives it back', async () => {
    const wrapper = mount(Dialog, { attachTo: document.body })
    const opener = wrapper.get<HTMLButtonElement>('#opener')
    opener.element.focus()
    await opener.trigger('click')
    await nextTick()
    expect(focused()).toBe('first')
    tab(true)
    expect(focused()).toBe('last')
    tab()
    expect(focused()).toBe('first')
    ;(wrapper.vm as unknown as { open: boolean }).open = false
    await nextTick()
    expect(focused()).toBe('opener')
    wrapper.unmount()
  })

  it('lets Tab leave when it is not modal, and takes the focus back only from inside', async () => {
    const wrapper = mount(Dialog, { attachTo: document.body, props: { modal: false } })
    const opener = wrapper.get<HTMLButtonElement>('#opener')
    const dialog = wrapper.vm as unknown as { open: boolean }
    const outside = document.body.appendChild(document.createElement('button'))
    outside.id = 'outside'
    for (const [leaves, after] of [
      [false, 'opener'],
      [true, 'outside'],
    ] as const) {
      opener.element.focus()
      dialog.open = true
      await nextTick()
      await nextTick()
      expect(focused()).toBe('first')
      tab(true)
      expect(focused()).toBe('first') // left to the browser
      if (leaves) outside.focus()
      dialog.open = false
      await nextTick()
      expect(focused()).toBe(after)
    }
    outside.remove()
    wrapper.unmount()
  })
})
