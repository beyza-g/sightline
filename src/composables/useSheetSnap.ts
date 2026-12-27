// The three heights of a bottom sheet, and the handle that moves between them (ADR-19). The sheet
// always has its full height and is moved down with a transform, so a drag never changes a layout.
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'

import { SHEET_SIZES, type SheetSize } from '@/stores/flow'

/** The row at the bottom that never moves, and the head above it: together the small sheet. */
export const PRICE_ROW = 90
export const HEAD = 76
/** What the full sheet leaves free at the top, with the ribbon and the top bar. */
export const FULL_GAP = 96
const HALF = 416
const HALF_SHARE = 0.62

const FLICK = 0.5 // px/ms
const FLICK_TIME = 100 // ms before the release that count for its speed
const DRAG_START = 5 // px; less is a tap

export type SheetHeights = Record<SheetSize, number>

export const sheetHeights = (viewport: number): SheetHeights => ({
  small: HEAD + PRICE_ROW,
  half: Math.min(HALF, Math.round(viewport * HALF_SHARE)),
  full: viewport - FULL_GAP,
})

/**
 * Where a released sheet goes: to the nearest height, or after a flick to the next one that way.
 * Speed in px/ms, positive while the sheet grows.
 */
export function snapTo(height: number, speed: number, heights: SheetHeights): SheetSize {
  if (speed > FLICK) return SHEET_SIZES.find((size) => heights[size] > height) ?? 'full'
  if (speed < -FLICK) return SHEET_SIZES.filter((size) => heights[size] < height).at(-1) ?? 'small'
  const distance = (size: SheetSize) => Math.abs(heights[size] - height)
  return SHEET_SIZES.reduce((best, size) => (distance(size) < distance(best) ? size : best))
}

/** A tap on the handle: small, half, full, and back to half. */
export const afterTap = (size: SheetSize): SheetSize => (size === 'half' ? 'full' : 'half')

/** An arrow key on the handle: one height up or down. */
export const afterStep = (size: SheetSize, step: 1 | -1): SheetSize =>
  SHEET_SIZES[SHEET_SIZES.indexOf(size) + step] ?? size

export interface Sample {
  time: number
  /** In px, along the way of the finger. */
  at: number
}
/** The speed at the release. A finger that has stopped before it has none. */
export function speedAt(time: number, samples: readonly Sample[]) {
  const recent = samples.filter((sample) => time - sample.time <= FLICK_TIME)
  const first = recent[0]
  if (!first || time <= first.time) return 0
  return (recent.at(-1)!.at - first.at) / (time - first.time)
}

/** `body` is the part that moves. Its CSS height is the full height of the sheet. */
export function useSheetSnap(body: Ref<HTMLElement | null>, size: Ref<SheetSize>) {
  const viewport = shallowRef(0)
  const heights = computed(() => sheetHeights(viewport.value))
  /** The last height below the full one: the map stays where that one put it. */
  const lower = shallowRef<Exclude<SheetSize, 'full'>>(size.value === 'full' ? 'half' : size.value)

  let observer: ResizeObserver | null = null
  let drag: { id: number; y: number; from: number; moved: boolean; samples: Sample[] } | null = null
  let dragged = false
  const dragging = shallowRef(false)

  /** The CSS transition takes it there, except from a finger or a new screen size. */
  function show(height: number, isAnimated: boolean) {
    const { style } = body.value!
    style.transition = isAnimated ? '' : 'none'
    style.transform = `translateY(${heights.value.full - height}px)`
  }
  /** Also in the middle of a transition. */
  const shown = () =>
    heights.value.full - new DOMMatrix(getComputedStyle(body.value!).transform).m42

  function measure() {
    const next = body.value!.offsetHeight + FULL_GAP
    if (next === viewport.value) return
    viewport.value = next
    drag = null
    dragging.value = false
    show(heights.value[size.value], false)
  }
  onMounted(() => {
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(body.value!)
  })
  onBeforeUnmount(() => observer?.disconnect())

  watch(
    size,
    (next) => {
      if (next !== 'full') lower.value = next
      if (body.value) show(heights.value[next], true)
    },
    { flush: 'post' },
  )

  function release(speed: number) {
    const next = snapTo(shown(), speed, heights.value)
    drag = null
    dragging.value = false
    if (next === size.value) show(heights.value[next], true)
    else size.value = next
  }

  const handle = {
    pointerdown(e: PointerEvent) {
      if (drag || e.button !== 0) return
      dragged = false
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, y: e.clientY, from: shown(), moved: false, samples: [] }
    },
    pointermove(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      const up = drag.y - e.clientY
      drag.moved ||= Math.abs(up) > DRAG_START
      if (!drag.moved) return
      dragged = dragging.value = true
      const { small, full } = heights.value
      const height = Math.min(full, Math.max(small, drag.from + up))
      drag.samples.push({ time: e.timeStamp, at: height })
      show(height, false)
    },
    pointerup(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      if (drag.moved) release(speedAt(e.timeStamp, drag.samples))
      else drag = null
    },
    /** The browser took the gesture over, for a pinch or a pan to the side. */
    pointercancel(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      if (drag.moved) release(0)
      else drag = null
    },
    click(e: MouseEvent) {
      // A drag ends with a click too. One from the keyboard has no detail.
      if (dragged && e.detail) return
      size.value = afterTap(size.value)
    },
    keydown(e: KeyboardEvent) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      e.preventDefault() // elsewhere the arrows move the group
      size.value = afterStep(size.value, e.key === 'ArrowUp' ? 1 : -1)
    },
  }

  return { heights, lower, dragging, handle }
}
