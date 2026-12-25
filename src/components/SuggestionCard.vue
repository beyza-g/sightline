<script setup lang="ts">
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { panel } from '@/copy'
import type { Suggestion } from '@/engine'
import SeatViewCanvas from './SeatViewCanvas.vue'

const props = defineProps<{ suggestion: Suggestion }>()
defineEmits<{ choose: [] }>()

const { describeView, placeLabel, formatPrice } = useEngine()
const view = computed(() => describeView(props.suggestion.group))
const place = computed(() => placeLabel(props.suggestion.group))
const alt = computed(() =>
  panel.preview(place.value, [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
</script>

<template>
  <li class="card">
    <div class="preview">
      <SeatViewCanvas :place="suggestion.group" :label="alt" thumb />
    </div>
    <!-- The button covers the whole card (::after), so one tap anywhere chooses it. -->
    <button type="button" @click="$emit('choose')">
      <span class="name">{{ suggestion.title }}</span>
      <span class="price">{{ formatPrice(suggestion.group.total) }}</span>
      <span class="place">{{ place }}</span>
      <span class="rating">{{ view.rating }} görüş</span>
    </button>
  </li>
</template>

<style scoped>
.card {
  position: relative;
  overflow: clip;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}
.card:hover {
  border-color: var(--blue);
}
.card:focus-within {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.preview {
  height: 190px;
}
button {
  display: grid;
  grid-template-columns: 1fr auto;
  width: 100%;
  padding: var(--space-14) var(--space-18) var(--space-16);
  border: 0;
  background: none;
  color: var(--ink);
  font: var(--size-small) / var(--leading) var(--font);
  text-align: left;
  cursor: pointer;
}
button::after {
  position: absolute;
  inset: 0;
  content: '';
}
button:focus-visible {
  outline: none;
}
.name,
.price {
  font-size: 18px;
  font-weight: 700;
}
.price,
.rating {
  justify-self: end;
}
.place,
.rating {
  color: var(--mute);
}
@container app (max-width: 760px) {
  .preview {
    height: 130px;
  }
}
</style>
