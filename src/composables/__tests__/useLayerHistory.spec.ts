import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRouter, createWebHistory, type Router } from 'vue-router'

import { addCrossFade } from '@/router/crossFade'
import { useFlowStore, type Layer } from '@/stores/flow'
import { useEngine } from '../useEngine'
import { useLayerHistory } from '../useLayerHistory'

const Venue = defineComponent({
  setup() {
    useLayerHistory()
    return () => null
  },
})
const Page = defineComponent(() => () => null)

let router: Router
let wrapper: VueWrapper
/** Of the entry of the venue without layers. */
let base: number

const flow = () => useFlowStore()
const position = () => history.state.position as number
const written = () => (history.state.layers ?? []) as Layer[]

/** The page as after a load: a new router, on the entry where the browser is. */
async function load() {
  router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', component: Page, meta: { step: 'event' } },
      { path: '/mekan', component: Venue, meta: { step: 'venue' } },
      { path: '/ozet', component: Page, meta: { step: 'sum' } },
    ],
  })
  addCrossFade(router)
  wrapper = mount({ template: '<RouterView />' }, { global: { plugins: [router] } })
  await router.isReady()
  await nextTick()
}

function unload() {
  wrapper.unmount()
  router.listening = false
  router.options.history.destroy()
}

/** Store and history show the same layers, with one entry for each. */
const settled = (layers: Layer[]) =>
  vi.waitFor(() => {
    expect(flow().layers).toEqual(layers)
    expect(written()).toEqual(layers)
    expect(position()).toBe(base + layers.length)
  })

const D7 = () => {
  const { fitGroup, sectionsById } = useEngine()
  return fitGroup(sectionsById.D!.rows[6]!.seats[3]!, 2)!
}

beforeEach(async () => {
  setActivePinia(createPinia())
  flow().setSize(2)
  history.replaceState(null, '', '/') // the last test left its entries
  await load()
  await router.push('/')
  await router.push('/mekan')
  base = position()
})
afterEach(() => {
  unload()
  vi.unstubAllGlobals()
})

describe('useLayerHistory', () => {
  it('Back closes compare, suggestions and the section, then leaves', async () => {
    flow().pick(D7())
    await settled(['section:D'])
    flow().suggestions = true
    await settled(['section:D', 'suggestions'])
    flow().openCompare()
    await settled(['section:D', 'suggestions', 'compare'])

    router.back()
    await settled(['section:D', 'suggestions'])
    router.back()
    await settled(['section:D'])
    expect(flow().selection!.key).toBe(D7().key)
    router.back()
    await settled([])
    expect(router.currentRoute.value.path).toBe('/mekan')
    router.back()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'))
  })

  it('Forward opens them again', async () => {
    flow().pick(D7())
    flow().suggestions = true
    flow().openCompare()
    await settled(['section:D', 'suggestions', 'compare'])
    const places = flow().compare!.map((group) => group.key)
    router.go(-3)
    await settled([])
    router.forward()
    await settled(['section:D'])
    router.go(2)
    await settled(['section:D', 'suggestions', 'compare'])
    expect(flow().compare!.map((group) => group.key)).toEqual(places)
  })

  const LAYERS: Layer[] = ['section:D', 'suggestions', 'compare']
  const orders = LAYERS.flatMap((a) =>
    LAYERS.filter((b) => b !== a).map((b) => [a, b, LAYERS.find((c) => c !== a && c !== b)!]),
  )
  const toggle = (layer: Layer, open: boolean) => {
    if (layer === 'suggestions') flow().suggestions = open
    else if (layer === 'compare') {
      if (open) flow().openCompare()
      else flow().compare = null
    } else flow().openSection(open ? 'D' : null)
  }

  it.each(orders)(
    'opened and closed by hand as %s, %s, %s: no entry too many',
    async (...order) => {
      const open = new Set<Layer>()
      const expected = () => LAYERS.filter((layer) => open.has(layer))
      for (const isOpen of [true, false]) {
        for (const layer of order) {
          toggle(layer, isOpen)
          if (isOpen) open.add(layer)
          else open.delete(layer)
          await settled(expected())
        }
      }
      expect(position()).toBe(base)
    },
  )

  it('changes in quick succession do not leave the venue', async () => {
    flow().pick(D7())
    flow().suggestions = true
    flow().openCompare()
    await settled(['section:D', 'suggestions', 'compare'])
    for (let i = 0; i < 3; i++) {
      flow().closeLayer()
      await nextTick()
    }
    await settled([])
    flow().openSection('F')
    await nextTick()
    flow().openSection('D')
    await settled(['section:D'])
    expect(router.currentRoute.value.path).toBe('/mekan')
  })

  it('a suggestion takes the place of the sheet, and leaves nothing behind Forward', async () => {
    flow().suggestions = true
    flow().openCompare()
    await settled(['suggestions', 'compare'])
    flow().pick(D7())
    await settled(['section:D'])
    expect(history.state.forward).toBeNull()
    router.back()
    await settled([])
  })

  it('a reload keeps the layers and their entries', async () => {
    flow().pick(D7())
    flow().suggestions = true
    await settled(['section:D', 'suggestions'])
    const saved = flow().snapshot()
    unload()
    setActivePinia(createPinia())
    flow().restore(saved)
    await load()
    await settled(['section:D', 'suggestions'])
    router.back()
    await settled(['section:D'])
    router.back()
    await settled([])
    expect(flow().selection!.key).toBe(D7().key)
  })

  it('goes back to the first entry while the size is not answered', async () => {
    flow().pick(D7())
    await settled(['section:D'])
    unload()
    setActivePinia(createPinia())
    await load()
    await settled([])
    expect(flow().asked).toBe(false)
  })

  it('the summary returns to the open section, by Back and by a link', async () => {
    flow().pick(D7())
    await settled(['section:D'])
    await router.push('/ozet')
    router.back()
    await settled(['section:D'])

    await router.push('/ozet')
    await router.push('/mekan')
    base += 3 // The section, the summary and the new entry of the venue
    await settled(['section:D'])
    router.back()
    await settled([])
    expect(router.currentRoute.value.path).toBe('/mekan')
  })

  it('does not open a section that does not exist', async () => {
    await router.push({ path: '/mekan', state: { layers: ['section:?'] }, force: true })
    await settled([])
    expect(flow().sectionId).toBeNull()
  })

  it('cross-fades to and from the event page, never between layers', async () => {
    const start = vi.fn<(update: () => Promise<void>) => { ready: Promise<void> }>((update) => {
      void update()
      return { ready: Promise.resolve() }
    })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    Object.assign(document, { startViewTransition: start })
    try {
      flow().openSection('D')
      await settled(['section:D'])
      router.back()
      await settled([])
      expect(start).not.toHaveBeenCalled()
      router.back()
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'))
      expect(start).toHaveBeenCalledOnce()
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition')
    }
  })
})
