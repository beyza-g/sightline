<script setup lang="ts">
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { panel, suggestions as copy } from '@/copy'
import type { Suggestion } from '@/engine'
import { useUiStore } from '@/stores/ui'
import RatingChip from './RatingChip.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'

const props = defineProps<{ suggestion: Suggestion; number: number }>()
defineEmits<{ choose: [] }>()

const ui = useUiStore()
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
      <span v-if="ui.isMobile" class="number" aria-hidden="true">{{ number }}</span>
    </div>
    <!-- The button covers the whole card (::after), so one tap anywhere chooses it. -->
    <button type="button" @click="$emit('choose')">
      <span class="name">{{ suggestion.title }}</span>
      <span class="price">{{ formatPrice(suggestion.group.total) }}</span>
      <span class="place">{{ place }}</span>
      <template v-if="ui.isMobile">
        <span class="facts">
          <RatingChip v-if="view.rating === 'Kısıtlı'" :rating="view.rating" />
          <template v-else>{{ view.rating }} görüş</template>
          · {{ view.chips.find((chip) => chip.key === 'angle')?.text }}
        </span>
        <span class="cta">{{ copy.choose }}</span>
      </template>
      <RatingChip v-else-if="view.rating === 'Kısıtlı'" class="score" :rating="view.rating" />
      <span v-else class="score">{{ view.rating }} görüş</span>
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
  position: relative;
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
.score {
  justify-self: end;
}
.place,
span.score:not(.low) {
  color: var(--mute);
}
@container app (max-width: 760px) {
  .card {
    flex: 0 0 calc(100% - 44px);
    scroll-snap-align: start;
    border: 0;
  }
  .preview {
    height: 150px;
    overflow: clip;
    border-radius: var(--radius-card);
  }
  .number {
    position: absolute;
    top: var(--space-10);
    left: var(--space-10);
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--amber);
    color: var(--amber-number);
    font-weight: 800;
  }
  button {
    padding: var(--space-10) 0 0;
  }
  .name {
    grid-column: 1 / -1;
    color: var(--blue);
    font-size: 14px;
  }
  .place,
  .price {
    grid-row: 2;
    color: var(--ink);
    font-size: 16px;
    font-weight: 700;
  }
  .place {
    grid-column: 1;
  }
  .price {
    grid-column: 2;
    white-space: nowrap;
  }
  .facts,
  .cta {
    grid-column: 1 / -1;
  }
  .facts {
    color: var(--mute);
  }
  .facts .rating {
    color: var(--low-text);
    font-size: 14px;
  }
  .cta {
    display: grid;
    place-items: center;
    min-height: 48px;
    margin-top: var(--space-10);
    border-radius: var(--radius-button);
    background: var(--blue);
    color: var(--white);
    font-size: 16px;
    font-weight: 650;
  }
}
</style>
