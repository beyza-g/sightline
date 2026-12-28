// When the seat view is drawn in 3D (docs/plan-v2.md §2). The 3D code is loaded here and nowhere
// else, and only while the browser has nothing better to do.
import { computed, markRaw, ref, shallowRef } from 'vue'

import type { Backdrop, VenueEngine } from '@/engine'

/** `auto` comes with B6; until then it is the same as `3d`. */
type Mode = '2d' | '3d' | 'auto'

/** Always 2D for these, also with ?render=3d. */
const EXCLUDED = ['(prefers-reduced-motion: reduce)', '(pointer: coarse)', '(max-width: 760px)']
const IDLE_TIMEOUT = 3000 // ms
const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i

/** The address that the page was loaded with: the router drops the query on the way to the venue. */
function mode(): Mode {
  const [entry] = performance.getEntriesByType?.('navigation') ?? []
  const query = entry ? new URL(entry.name, location.href).search : location.search
  const asked = new URLSearchParams(query).get('render') ?? import.meta.env.VITE_RENDERER
  return asked === '3d' || asked === 'auto' ? asked : '2d'
}

/** WebGL2 on a graphics card. Software would be slower than the 2D canvas. */
function hasHardwareWebGL2() {
  const gl = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !SOFTWARE.test(name)
}

const savesData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

const built = shallowRef<Backdrop | null>(null)
const excluded = ref(false)
let started = false

/** The 3D scene, once it can be drawn. null means 2D. */
export const backdrop = computed(() => (excluded.value ? null : built.value))

const whenIdle = (callback: () => void) => {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(callback, { timeout: IDLE_TIMEOUT })
  } else setTimeout(callback, 200) // Safari
}
const idle = () => new Promise<void>(whenIdle)

/**
 * Loads the 3D code and builds the scene, once per page, after the venue is on the screen and
 * works. Any failure leaves the view in 2D.
 */
export async function prepareBackdrop(engine: VenueEngine) {
  if (started || mode() === '2d') return
  const queries = EXCLUDED.map((query) => window.matchMedia(query))
  const update = () => (excluded.value = queries.some((query) => query.matches))
  update()
  if (excluded.value || savesData()) return
  started = true
  queries.forEach((query) => query.addEventListener('change', update))
  try {
    await new Promise<void>((resolve) => engine.whenReady(resolve))
    await idle()
    if (!hasHardwareWebGL2()) return
    const { createBackdrop } = await import('@/renderer3d')
    await idle()
    const scene = markRaw(createBackdrop(engine, { bloom: true }))
    scene.onLost(() => (built.value = null))
    built.value = scene
  } catch (error) {
    console.warn('The 3D view is not available:', error)
  }
}

import.meta.hot?.dispose(() => built.value?.dispose())
