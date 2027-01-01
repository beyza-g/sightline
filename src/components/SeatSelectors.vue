<script setup lang="ts">
// Blok ▾ · Sıra ▾ · Koltuk ▾: any place without the map. A phone shows row and seat only for a
// chosen seat. Desktop always shows them: the row is on in an open section, the seat with a seat.
import { computed, nextTick, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { seatNumbers, seatState, selectors, venue } from '@/copy'
import type { Group, SeatGroup } from '@/engine'
import { useUiStore } from '@/stores/ui'
import SelectMenu from './SelectMenu.vue'

const props = defineProps<{
  /** The open section, or "P". */
  sectionId: string | null
  /** The selected place in it. */
  place: Group | null
  size: number
}>()
const emit = defineEmits<{ section: [id: string]; pick: [group: SeatGroup] }>()

const ui = useUiStore()
const {
  sectionsById,
  sectionOptions,
  rowsWithRoom,
  rowGroups,
  placeInRow,
  middleOfRow,
  formatPrice,
} = useEngine()

const sections = sectionOptions().map(({ id, name, price, restrictedPrice, soldOut }) => ({
  value: id,
  label: name,
  details: soldOut
    ? [venue.soldOut]
    : [
        formatPrice(price),
        ...(restrictedPrice ? [venue.restrictedFrom(formatPrice(restrictedPrice))] : []),
      ],
  disabled: soldOut,
}))
const sectionText = computed(
  () => sections.find(({ value }) => value === props.sectionId)?.label ?? selectors.section,
)

/** Only a seat of the open section: the desktop panel may still show one of another. */
const seated = computed(() => {
  const { place, sectionId } = props
  return place && !place.pit && place.section.id === sectionId ? place : null
})
const section = computed(() => seated.value?.section ?? sectionsById[props.sectionId ?? ''])

const rows = computed(() =>
  section.value
    ? rowsWithRoom(section.value, props.size).map(({ row, rowIndex, accessibleOnly }) => ({
        value: rowIndex,
        label: venue.row(row.row),
        details: accessibleOnly ? [seatState.accessible] : [],
      }))
    : [],
)
const groups = computed(() =>
  seated.value ? rowGroups(seated.value.section, seated.value.rowIndex, props.size) : [],
)
const seats = computed(() =>
  groups.value.map((group) => ({
    value: group.key,
    label: seatNumbers(group),
    details: [
      ...(group.accessible ? [seatState.accessible] : []),
      ...(group.seats.some((seat) => seat.restricted) ? [seatState.restricted] : []),
    ],
  })),
)

const root = useTemplateRef('root')
/** Sıra and Koltuk go with the seat. When one of them had the focus, Blok gets it. */
watch(
  () => !!seated.value,
  async (isSeated) => {
    if (isSeated || !root.value?.contains(document.activeElement)) return
    await nextTick()
    if (!root.value?.contains(document.activeElement)) root.value?.querySelector('button')?.focus()
  },
)

function chooseRow(rowIndex: number) {
  const { value: current } = seated
  // The same row again: only the suggestions close.
  if (current && rowIndex === current.rowIndex) return emit('pick', current)
  const group = current
    ? placeInRow(current, rowIndex)
    : middleOfRow(section.value!, rowIndex, props.size)
  if (group) emit('pick', group)
}
function chooseSeat(key: string) {
  const group = groups.value.find((option) => option.key === key)
  if (group) emit('pick', group)
}
</script>

<template>
  <div ref="root" class="selectors" role="group" :aria-label="venue.breadcrumb">
    <SelectMenu
      class="section"
      data-testid="section-menu"
      :name="selectors.section"
      :text="sectionText"
      :options="sections"
      :current="sectionId"
      @choose="$emit('section', $event)"
    />
    <template v-if="seated || !ui.isMobile">
      <SelectMenu
        :name="selectors.row"
        :text="seated ? venue.row(seated.row.row) : selectors.row"
        :options="rows"
        :current="seated?.rowIndex"
        :disabled="!rows.length"
        @choose="chooseRow"
      />
      <SelectMenu
        :name="selectors.seat"
        :text="seated ? seatNumbers(seated) : selectors.seat"
        :options="seats"
        :current="seated?.key"
        :disabled="!seated"
        @choose="chooseSeat"
      />
    </template>
  </div>
</template>

<style scoped>
.selectors {
  display: flex;
}
.selectors > * {
  flex: 1 0 auto;
}
/* A hairline between two of them. */
.selectors > * + * {
  background: linear-gradient(var(--glass-line), var(--glass-line)) left / 1px 18px no-repeat;
}
</style>
