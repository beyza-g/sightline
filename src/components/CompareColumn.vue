<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useSlideIn } from '@/composables/useSlideIn'
import { compare, panel, placeTitle } from '@/copy'
import type { Group } from '@/engine'
import AppButton from './AppButton.vue'
import PlaceFacts from './PlaceFacts.vue'
import PlanInset from './PlanInset.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import ViewChips from './ViewChips.vue'

const props = defineProps<{
  group: Group
  /** The first column, which the others are compared with; null in that column itself. */
  base: Group | null
  /** The place that is selected now. */
  current: boolean
}>()
defineEmits<{ choose: [] }>()

const { describeView, placeLabel, formatPrice, compareDifferences } = useEngine()
useSlideIn(useTemplateRef('column'), () => ({ x: 24, opacity: 0 }), 0.35, 'power2.out')

const view = computed(() => describeView(props.group))
const title = computed(() => placeTitle(props.group, placeLabel(props.group)))
const alt = computed(() =>
  panel.preview(placeLabel(props.group), [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
const words = computed(() => {
  if (props.base) return compareDifferences(props.base, props.group)
  return [props.current ? compare.current : compare.base]
})
</script>

<template>
  <li ref="column" class="column">
    <div class="preview">
      <SeatViewCanvas :place="group" :label="alt" thumb />
      <PlanInset class="inset" :place="group" />
    </div>
    <div class="title">
      <h3>{{ title }}</h3>
      <strong>{{ formatPrice(group.total) }}</strong>
      <PlaceFacts class="facts" :place="group" :rating="view.rating" />
    </div>
    <ViewChips :chips="view.chips" plain />
    <ul class="differences">
      <li v-for="word in words" :key="word">{{ word }}</li>
    </ul>
    <AppButton :variant="current ? 'faded' : 'primary'" @click="$emit('choose')">
      {{ current ? compare.keep : compare.choose }}<span class="sr-only">: {{ title }}</span>
    </AppButton>
  </li>
</template>

<style scoped>
/* Preview, title, chips, differences, button: one shared row each. */
.column {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 5;
  row-gap: var(--space-12);
}
.preview {
  position: relative;
  min-height: 0;
  overflow: clip;
  border-radius: var(--radius-card);
}
.preview > canvas:first-child {
  position: absolute;
  inset: 0;
}
.inset {
  --inset-width: 132px;
  --inset-height: 98px;

  position: absolute;
  top: 10px;
  left: 10px;
}
.column > ul {
  align-self: start;
}
.title {
  align-self: start;
  display: grid;
  grid-template-columns: 1fr auto;
  align-content: start;
  gap: var(--space-4) var(--space-12);
}
.facts {
  grid-column: 1 / -1;
}
h3,
.title strong {
  margin: 0;
  font-size: var(--size-compare-title);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.title strong {
  white-space: nowrap;
}
.differences {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4) var(--space-14);
  margin: 0;
  padding: 0;
  color: var(--blue);
  font-weight: 700;
  list-style: none;
}
.button {
  font-weight: 650;
}
/* A low window: the button stays at the bottom while its column scrolls. */
@media (max-height: 799.98px) {
  .button {
    position: sticky;
    bottom: var(--space-12);
    box-shadow: 0 0 0 var(--space-12) var(--white);
  }
}
</style>
