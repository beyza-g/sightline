// A swipe over the seat view of a phone: the camera follows the finger to the next place, and the
// release selects it or lets the camera return (ADR-19).
import { watch } from 'vue'

import type { Group, ViewPoint } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useEngine } from './useEngine'
import { speedAt, type Sample } from './useSheetSnap'

const SHARE = 0.22 // of the width
const FLICK = 0.45 // px/ms
/** At the end of a row the view follows the finger only this much. */
const RESISTANCE = 0.22
const DRAG_START = 5 // px; less is a tap

type Side = 'left' | 'right'

/** The picture follows the finger, so the place to the right comes with a swipe to the left. */
export const sideOf = (dx: number): Side => (dx < 0 ? 'right' : 'left')

/** The share of the way to the next place. */
export const shareOf = (dx: number, width: number, hasNext: boolean) =>
  Math.min(1, Math.abs(dx) / width) * (hasNext ? 1 : RESISTANCE)

/** Far enough, or a flick. A flick back to the start stays, however far the finger was. */
export function commits(dx: number, speed: number, width: number) {
  if (Math.abs(speed) >= FLICK) return Math.sign(speed) === Math.sign(dx)
  return Math.abs(dx) >= width * SHARE
}

export interface SwipeView {
  between: (to: ViewPoint, share: number) => void
  back: () => void
}

interface Drag {
  id: number
  x: number
  y: number
  width: number
  moved: boolean
  samples: Sample[]
}

export function useSeatSwipe(place: () => Group, view: { readonly value: SwipeView | null }) {
  const engine = useEngine()
  const flow = useFlowStore()
  let drag: Drag | null = null

  // Moved by something else, such as an arrow key: the camera goes there without the finger.
  watch(place, () => (drag = null), { flush: 'sync' })

  return {
    pointerdown(e: PointerEvent) {
      if (drag || e.button !== 0) return
      const { clientWidth: width } = e.currentTarget as HTMLElement
      const { pointerId: id, clientX: x, clientY: y } = e
      drag = { id, x, y, width, moved: false, samples: [{ time: e.timeStamp, at: 0 }] }
    },
    pointermove(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      const dx = e.clientX - drag.x
      if (!drag.moved) {
        const dy = e.clientY - drag.y
        if (Math.max(Math.abs(dx), Math.abs(dy)) <= DRAG_START) return
        // Up and down belong to the sheet.
        if (Math.abs(dy) >= Math.abs(dx)) return void (drag = null)
        drag.moved = true
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      }
      drag.samples.push({ time: e.timeStamp, at: dx })
      const side = sideOf(dx)
      const next = engine.moveGroup(place(), side)
      const to = next ?? engine.pointBeside(place(), side)
      view.value?.between(to, shareOf(dx, drag.width, !!next))
    },
    pointerup(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      const { x, width, moved, samples } = drag
      drag = null
      if (!moved) return
      const dx = e.clientX - x
      const before = place()
      if (commits(dx, speedAt(e.timeStamp, samples), width)) flow.move(sideOf(dx))
      if (flow.selection === before) view.value?.back()
    },
    /** The browser took the gesture over, for a pinch or to scroll the sheet. */
    pointercancel(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      drag = null
      view.value?.back()
    },
  }
}
