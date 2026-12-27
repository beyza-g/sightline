<script setup lang="ts">
// Blok ▾ · Sıra ▾ · Koltuk ▾: any place without the map. Row and seat only show for a chosen seat.
import { computed, nextTick, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { seatNumbers, seatState, selectors, venue } from '@/copy'
import type { Group, SeatGroup } from '@/engine'
import SelectMenu from './SelectMenu.vue'

const props = defineProps<{
  /** The open section, or "P". */
  sectionId: string | null
  /** The selected place in it. */
  place: Group | null
  size: number
}>()
const emit = defineEmits<{ section: [id: string]; pick: [group: SeatGroup] }>()

const { sectionOptions, rowsWithRoom, rowGroups, placeInRow, formatPrice } = useEngine()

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

const seated = computed(() => (props.place && !props.place.pit ? props.place : null))

const rows = computed(() =>
  seated.value
    ? rowsWithRoom(seated.value.section, props.size).map(({ row, rowIndex, accessibleOnly }) => ({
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
  if (!current || rowIndex === current.rowIndex) return
  const group = placeInRow(current, rowIndex)
  if (group) emit('pick', group)
}
function chooseSeat(key: string) {
  const group = groups.value.find((option) => option.key === key)
  if (group && key !== seated.value?.key) emit('pick', group)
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
    <template v-if="seated">
      <SelectMenu
        :name="selectors.row"
        :text="venue.row(seated.row.row)"
        :options="rows"
        :current="seated.rowIndex"
        @choose="chooseRow"
      />
      <SelectMenu
        :name="selectors.seat"
        :text="seatNumbers(seated)"
        :options="seats"
        :current="seated.key"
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
