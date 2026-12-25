<script setup lang="ts">
// The seats of the open section for the keyboard and screen readers (ADR-1, ADR-10). The canvas
// draws the seats; this grid has one invisible cell per seat, and the focused cell lies on its seat.
import { nextTick, shallowRef, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { seatLabel, venue } from '@/copy'
import type { Group, Seat, Section } from '@/engine'

export interface Spot {
  x: number
  y: number
  /** Diameter in px. */
  size: number
}

const props = defineProps<{
  section: Section
  selection: Group | null
  size: number
  /** Where the focused seat is on the canvas. */
  spot: Spot | null
}>()
const emit = defineEmits<{ preview: [seat: Seat | null]; choose: [seat: Seat] }>()

const { fitGroup, formatPrice } = useEngine()
const grid = useTemplateRef('grid')

const middle = ({ seats }: Group) => seats[(seats.length - 1) >> 1]

/** The selected place, or the first seat where the group fits. */
function firstSeat(): Seat {
  const { section, selection, size } = props
  const seats = section.rows.flatMap((row) => row.seats)
  const selected = selection?.section === section ? middle(selection) : undefined
  return selected ?? seats.find((s) => s.state !== 'accessible' && fitGroup(s, size)) ?? seats[0]!
}

/** The one cell that Tab reaches. */
const active = shallowRef(firstSeat())
const isSelected = (seat: Seat) => !!props.selection?.seats.includes(seat)

const cell = () => grid.value?.querySelector<HTMLElement>('[tabindex="0"]')
async function focus() {
  await nextTick()
  // The cell may be outside the box while the map glides, so the browser must not scroll to it.
  cell()?.focus({ preventScroll: true })
}

function goTo(seat: Seat) {
  const hadFocus = grid.value?.contains(document.activeElement)
  active.value = seat
  if (hadFocus) void focus()
}

watch(
  () => props.section,
  () => (active.value = firstSeat()),
)
watch(
  () => props.selection,
  (selection) => {
    if (selection?.section === props.section && !isSelected(active.value)) {
      goTo(middle(selection)!)
    }
  },
)

/** Same directions as the step buttons: left and right in the row, up = one row forward. */
function next(key: string): Seat | null | undefined {
  const { sectionRef, rowRef, rowIndex, index } = active.value
  // Seat numbers in "Sağ Yan" run the other way when you face the stage.
  const right = sectionRef.id === 'R' ? -1 : 1
  const inRow = (offset: number) => {
    const { seats } = sectionRef.rows[rowIndex + offset] ?? {}
    return seats?.[Math.round((index / (rowRef.seats.length - 1)) * (seats.length - 1))]
  }
  if (key === 'ArrowLeft') return rowRef.seats[index - right]
  if (key === 'ArrowRight') return rowRef.seats[index + right]
  if (key === 'ArrowUp') return inRow(-1)
  if (key === 'ArrowDown') return inRow(1)
  if (key === 'Home') return rowRef.seats.at(right > 0 ? 0 : -1)
  if (key === 'End') return rowRef.seats.at(right > 0 ? -1 : 0)
  return null
}

function onKeydown(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  const seat = next(e.key)
  if (seat === null) return
  e.preventDefault() // also at the end of a row: the key must not move the selected group
  if (seat) goTo(seat)
}

/** Only for the keyboard: after a mouse click the pointer has its own preview. */
function onFocus(e: FocusEvent, seat: Seat) {
  if ((e.target as HTMLElement).matches(':focus-visible')) emit('preview', seat)
}

defineExpose({ focus })
</script>

<template>
  <div
    ref="grid"
    class="grid"
    role="grid"
    :aria-label="venue.seats(section.name)"
    @keydown="onKeydown"
  >
    <div v-for="row in section.rows" :key="row.row" role="row" :aria-label="venue.row(row.row)">
      <button
        v-for="seat in row.seats"
        :key="seat.id"
        type="button"
        role="gridcell"
        :tabindex="seat === active ? 0 : -1"
        :aria-label="seatLabel(seat, isSelected(seat), formatPrice(seat.price))"
        :aria-selected="isSelected(seat)"
        :style="
          seat === active && spot
            ? {
                width: `${spot.size}px`,
                height: `${spot.size}px`,
                transform: `translate(${spot.x - spot.size / 2}px, ${spot.y - spot.size / 2}px)`,
              }
            : undefined
        "
        @focus="onFocus($event, seat)"
        @blur="emit('preview', null)"
        @click="emit('choose', seat)"
      ></button>
    </div>
  </div>
</template>

<style scoped>
/* The cells never take the pointer: the canvas does its own hit tests. */
button {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  pointer-events: none;
}
button:focus-visible {
  outline-offset: 2px;
}
</style>
