// What the seat panel of the desktop and the seat sheet of a phone share: the words about the
// place, and the focus, which moves in and goes back when it closes.
import { computed, nextTick, onBeforeUnmount, onMounted } from 'vue'

import { panel as copy } from '@/copy'
import type { Group } from '@/engine'
import { useEngine } from './useEngine'

export interface SeatPanelProps {
  place: Group
  /**
   * Closed with the focus inside, and what had it before is gone. A prop and not an event: it is
   * called after the panel is unmounted.
   */
  lostFocus: (sectionId: string) => void
}

/** Under the total: the price of one, if all have the same, and that the fee is in it. */
export function priceNoteOf({ pit, seats, size }: Group) {
  const onePrice = new Set(seats.map((seat) => seat.price)).size === 1
  return !pit && size > 1 && onePrice
    ? copy.perPerson(useEngine().formatPrice(seats[0]!.price))
    : copy.feeIncluded
}

export function useSeatPanel(props: SeatPanelProps, root: () => HTMLElement | null | undefined) {
  const engine = useEngine()
  const view = computed(() => engine.describeView(props.place))
  const label = computed(() => engine.placeLabel(props.place))
  const previewLabel = computed(() =>
    copy.preview(label.value, [
      `${view.value.rating} görüş`,
      ...view.value.chips.map((chip) => chip.text),
    ]),
  )
  const details = computed(() => {
    const { distance, azimuth, visibleShare } = view.value
    const height = Math.round((props.place.eye - (engine.geometry.stage.z as number)) * 10) / 10
    return copy.detailsText(
      Math.round(distance),
      height,
      Math.round(Math.abs(azimuth)),
      Math.round(visibleShare),
    )
  })

  const focus = () => root()?.focus({ preventScroll: true })
  let returnTo: HTMLElement | null = null

  onMounted(() => {
    returnTo = document.activeElement as HTMLElement | null
    focus()
  })
  onBeforeUnmount(() => {
    if (!root()?.contains(document.activeElement)) return
    const sectionId = props.place.section.id
    // After the flush: the map may be about to remove the seat that had the focus.
    void nextTick(() => {
      // The other layout has opened for the same place and has the focus.
      if (document.activeElement !== document.body) return
      if (returnTo?.isConnected && returnTo !== document.body) {
        returnTo.focus({ preventScroll: true })
      } else props.lostFocus(sectionId)
    })
  })

  return { view, label, previewLabel, details, focus }
}
