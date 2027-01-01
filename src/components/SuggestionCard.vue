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

const props = defineProps<{
  suggestion: Suggestion
  number: number
  /** Amber on the map, beside it. A phone marks no card: only one is in view. */
  active?: boolean
}>()
defineEmits<{
  choose: []
  /** The pointer or the focus came to the card. */
  reach: []
}>()

const ui = useUiStore()
const flow = useFlowStore()
const { describeView, placeLabel, formatPrice } = useEngine()
const view = computed(() => describeView(props.suggestion.group))
const place = computed(() => placeLabel(props.suggestion.group))
const warning = computed(() => warningOf(view.value))
const isCurrent = computed(() => props.suggestion.group.key === flow.selection?.key)
/** Not for a card that opened under a pointer at rest. */
const hasMoved = ({ movementX, movementY }: PointerEvent) => !!(movementX || movementY)

/** "C Blok'u seç", or "C Blok'a geç" from another place. No suggestion is in the standing area. */
const action = computed(() => {
  const { id } = props.suggestion.group.section
  if (isCurrent.value) return compare.keep
  return flow.selection ? compare.moveTo(id) : compare.pick(id)
})
const alt = computed(() =>
  panel.preview(place.value, [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
</script>

<template>
  <!-- A phone: a card with one button. -->
  <li v-if="!ui.suggestsBeside" class="card">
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
  <!-- Beside the map: the view on the left. The click area of the button is the whole card. -->
  <li
    v-else
    class="card beside"
    :class="{ active, chosen: isCurrent }"
    @pointermove="hasMoved($event) && $emit('reach')"
    @focusin="$emit('reach')"
  >
    <div class="preview">
      <SeatViewCanvas :place="suggestion.group" :label="alt" thumb whole-stage />
      <span class="number" :class="{ on: active }" aria-hidden="true">{{ number }}</span>
      <PlaceTag v-if="isCurrent" class="current" tone="you">{{ compare.current }}</PlaceTag>
      <PlaceTag v-if="warning" class="bottom-right" tone="warning">{{ warning }}</PlaceTag>
    </div>
    <div class="text">
      <span class="kind">{{ suggestion.title }}</span>
      <h3>{{ place }}</h3>
      <strong>{{ formatPrice(suggestion.group.total) }}</strong>
      <RatingChip :rating="view.rating" />
      <AppButton class="choose" :variant="isCurrent ? 'keep' : 'primary'" @click="$emit('choose')">
        {{ action }}<span class="sr-only">: {{ place }}</span>
      </AppButton>
    </div>
  </li>
</template>

<style scoped>
.preview {
  position: relative;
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
.kind {
  color: var(--blue);
  font-size: 14px;
  font-weight: 650;
}
h3 {
  margin: 0;
}
.beside {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 226px;
  overflow: clip;
  border-radius: var(--radius-card);
  background: var(--white);
  color: var(--card-ink);
  transition: background-color var(--time-button) ease;
}
/* The frame lies over the view, and only its opacity changes. */
.beside::after {
  position: absolute;
  inset: 0;
  z-index: 1;
  border: 2px solid var(--card-ink);
  border-radius: inherit;
  pointer-events: none;
  content: '';
  opacity: 0;
  transition: opacity var(--time-button) ease;
}
.beside.active::after {
  opacity: 1;
}
/* The current place keeps its frame, whichever card is active. */
.beside.chosen::after {
  border: 4px solid var(--amber);
  opacity: 1;
}
.beside .number.on {
  background: var(--amber);
}
.beside .current {
  position: absolute;
  top: 11px;
  left: 46px;
}
.text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: var(--space-12) 13px var(--space-14);
  line-height: 1.4;
}
.text h3 {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.015em;
  white-space: nowrap;
}
.text strong {
  font-size: 20px;
  font-weight: 750;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.text .rating {
  gap: 6px;
  font-size: 14px;
}
.text .choose {
  width: 200px;
  min-height: var(--chip-height);
  margin-top: auto;
  padding: 0;
  font-size: 15px;
}
/* One control for the whole card: over everything in it. */
.beside .choose::after {
  position: absolute;
  inset: 0;
  content: '';
}
/* Pressed, a button shrinks. Here its area would then leave the pointer, and the click be lost. */
.beside .text .choose:active:not(:disabled) {
  transform: none;
}
@media (hover: hover) {
  .beside:hover {
    background: var(--white-hover);
  }
}
/* A narrow panel: the labels stay inside the view. */
@container app (max-width: 960px) {
  .beside .current {
    top: 44px;
    left: var(--space-10);
  }
  .beside .bottom-right {
    max-width: calc(100% - 2 * var(--space-10));
    border-radius: 12px;
    text-align: center;
    white-space: normal;
  }
}
@container app (max-width: 879.98px) {
  .card {
    position: relative;
    display: flex;
    flex: 0 0 min(324px, 100% - 24px);
    flex-direction: column;
    color: var(--card-ink);
    scroll-snap-align: start;
  }
  .preview {
    flex: 1 1 0;
    min-height: 60px;
    margin-bottom: var(--space-8);
    overflow: clip;
    border-radius: var(--radius-card);
  }
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: 25px;
    white-space: nowrap;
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
