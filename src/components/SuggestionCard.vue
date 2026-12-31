<script setup lang="ts">
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { warningOf } from '@/composables/useComparePlaces'
import { compare, panel, suggestions as copy } from '@/copy'
import type { Suggestion } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import PlaceTag from './PlaceTag.vue'
import RatingChip from './RatingChip.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'

const props = defineProps<{ suggestion: Suggestion; number: number }>()
defineEmits<{ choose: [] }>()

const ui = useUiStore()
const flow = useFlowStore()
const { describeView, placeLabel, formatPrice } = useEngine()
const view = computed(() => describeView(props.suggestion.group))
const place = computed(() => placeLabel(props.suggestion.group))
const warning = computed(() => warningOf(view.value))
const isCurrent = computed(() => props.suggestion.group.key === flow.selection?.key)
const alt = computed(() =>
  panel.preview(place.value, [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
</script>

<template>
  <!-- A phone: a card with one button. -->
  <li v-if="ui.isMobile" class="card">
    <div class="preview">
      <SeatViewCanvas :place="suggestion.group" :label="alt" thumb whole-stage />
      <span class="number" aria-hidden="true">{{ number }}</span>
      <PlaceTag v-if="warning" class="bottom-right" tone="warning">{{ warning }}</PlaceTag>
    </div>
    <div class="line">
      <span class="kind">{{ suggestion.title }}</span>
      <PlaceTag v-if="isCurrent" class="current" tone="you">{{ compare.current }}</PlaceTag>
      <strong>{{ formatPrice(suggestion.group.total) }}</strong>
    </div>
    <h3>{{ place }}</h3>
    <p class="facts">
      <RatingChip :rating="view.rating" />
      · {{ view.chips.find((chip) => chip.key === 'angle')?.text }}
    </p>
    <AppButton class="choose" :variant="isCurrent ? 'keep' : 'primary'" @click="$emit('choose')">
      {{ isCurrent ? compare.keep : copy.choose }}<span class="sr-only">: {{ place }}</span>
    </AppButton>
  </li>
  <li v-else class="card">
    <div class="preview">
      <SeatViewCanvas :place="suggestion.group" :label="alt" thumb />
    </div>
    <!-- The button covers the whole card (::after), so one tap anywhere chooses it. -->
    <button type="button" class="whole" @click="$emit('choose')">
      <span class="name">{{ suggestion.title }}</span>
      <span class="price">{{ formatPrice(suggestion.group.total) }}</span>
      <span class="place">{{ place }}</span>
      <RatingChip v-if="view.rating === 'Kısıtlı'" class="score" :rating="view.rating" />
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
.whole {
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
.whole::after {
  position: absolute;
  inset: 0;
  content: '';
}
.whole:focus-visible {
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
    display: flex;
    flex: 0 0 min(324px, 100% - 24px);
    flex-direction: column;
    overflow: visible;
    border: 0;
    border-radius: 0;
    color: var(--card-ink);
    scroll-snap-align: start;
  }
  .card:focus-within {
    outline: none;
  }
  .preview {
    flex: 1 1 0;
    height: auto;
    min-height: 60px;
    margin-bottom: var(--space-8);
    overflow: clip;
    border-radius: var(--radius-card);
  }
  .preview > canvas {
    position: absolute;
    inset: 0;
  }
  .number {
    position: absolute;
    top: var(--space-10);
    left: var(--space-10);
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--white);
    font-size: 14px;
    font-weight: 750;
  }
  .bottom-right {
    position: absolute;
    right: var(--space-10);
    bottom: var(--space-10);
  }
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: 25px;
    white-space: nowrap;
  }
  .kind {
    color: var(--blue);
    font-size: 14px;
    font-weight: 650;
  }
  .line .current {
    padding: 3px var(--space-8);
    font-size: 12px;
  }
  .line strong {
    margin-left: auto;
    font-size: 18px;
    font-weight: 750;
    letter-spacing: -0.02em;
  }
  h3,
  .facts {
    margin: 0;
  }
  h3 {
    font-size: 16px;
    font-weight: 700;
    line-height: 1.4;
  }
  .facts {
    display: flex;
    align-items: center;
    gap: 5px;
    line-height: 1.5;
    color: var(--mute);
    font-size: 14px;
  }
  .choose {
    flex: none;
    min-height: 48px;
    margin-top: var(--space-10);
    font-size: 16px;
  }
}
</style>
