<script setup lang="ts">
// The last question: the right place, the right date, the right price? The view and the facts, in
// one column on a phone, and in a card beside the view on desktop.
import { computed } from 'vue'

import { warningOf } from '@/composables/useComparePlaces'
import { useEngine } from '@/composables/useEngine'
import { panel, placeTitle, summary as copy } from '@/copy'
import type { Group } from '@/engine'
import { SUMMARY_CARD_WIDTH, useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import PlanInset from './PlanInset.vue'
import PriceSplit from './PriceSplit.vue'
import RatingChip from './RatingChip.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'

const props = defineProps<{ place: Group }>()
defineEmits<{ complete: [] }>()

const ui = useUiStore()
const hasCard = computed(() => ui.width >= SUMMARY_CARD_WIDTH)
const engine = useEngine()
const view = computed(() => engine.describeView(props.place))
const label = computed(() => engine.placeLabel(props.place))
const previewLabel = computed(() =>
  panel.preview(label.value, [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
/** Only a restricted place says something about its view here. */
const warning = computed(() => warningOf(view.value))
/**
 * Among the crowd the lower part of a high picture is only dark backs. Every other place looks
 * straight ahead.
 */
const tilt = computed(() => (props.place.pit ? 0.12 : 0))
</script>

<template>
  <article class="choice">
    <div class="view">
      <SeatViewCanvas :place="place" :label="previewLabel" :tilt="tilt" whole-stage />
    </div>
    <div class="card">
      <h2>{{ placeTitle(place, label) }}</h2>
      <p v-if="warning" class="warning">
        <RatingChip :rating="view.rating" /><span>· {{ warning }}</span>
      </p>
      <PlanInset v-if="hasCard" class="plan" :place="place" />
      <p class="event wide">{{ copy.event }}</p>
      <p class="when">{{ copy.date }}</p>
      <p class="when venue">{{ copy.venue }}</p>
      <PriceSplit :place="place" />
      <AppButton class="complete" @click="$emit('complete')">{{ copy.complete }}</AppButton>
      <p class="note">{{ copy.note }}</p>
    </div>
  </article>
</template>

<style scoped>
/* Up to the end of the screen: the view and the card are equally high. */
.choice {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) 384px;
  gap: 32px;
  height: max(466px, 100dvh - 185px);
}
.view {
  position: relative;
  overflow: clip;
  border-radius: var(--radius-card);
}
.view :deep(canvas) {
  position: absolute;
  inset: 0;
}
/* The place and the night at the top, the price and the button at the bottom. */
.card {
  display: flex;
  flex-direction: column;
  padding: var(--space-24) var(--space-28);
  border-radius: var(--radius-card);
  background: var(--white);
}
/* In a low window only the plan gets smaller. */
.card > * {
  flex: none;
}
.card .plan {
  flex: 0 1 176px;
  width: 100%;
  min-height: 48px;
  margin-top: var(--space-14);
  background: var(--night);
}
h2,
p {
  margin: 0;
}
h2 {
  font-size: 23px;
  font-weight: 750;
  line-height: 1.25;
  letter-spacing: -0.028em;
}
.warning {
  display: flex;
  flex-wrap: wrap;
  gap: 0 5px;
  margin-top: var(--space-4);
  color: var(--low-text);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}
.warning .rating {
  gap: 6px;
  font-size: inherit;
}
.event {
  margin-top: var(--space-18);
  font-size: 21px;
  font-weight: 800;
  line-height: 1.25;
}
.when {
  color: var(--mute);
  font-size: 14.5px;
  line-height: 21px;
}
.venue {
  margin-bottom: var(--space-14);
}
.card .price {
  margin-top: auto;
  padding-top: var(--space-14);
  border-top: 1px solid var(--line);
}
.complete {
  width: 100%;
  min-height: 56px;
  margin-top: var(--space-14);
}
.note {
  margin-top: var(--space-10);
  color: var(--mute);
  font-size: 13.5px;
  text-align: center;
}
/* One column, as high as the screen: the view takes what the words leave. */
@container app (max-width: 1023.98px) {
  .choice {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-14);
    height: auto;
  }
  .view {
    flex: 1;
    min-height: 100px;
    border-radius: var(--radius-button);
  }
  .card {
    padding: 0;
    border-radius: 0;
    background: none;
  }
  h2 {
    font-size: 21px;
  }
  .warning {
    margin-top: 2px;
  }
  .event {
    margin-top: var(--space-10);
    font-size: 17px;
  }
  .when {
    font-size: 14px;
    line-height: 20px;
  }
  .venue {
    margin-bottom: var(--space-12);
  }
  .card .price {
    margin-top: 0;
    padding-top: var(--space-10);
  }
  .complete {
    min-height: 50px;
    margin-top: var(--space-10);
  }
  .note {
    margin-top: var(--space-8);
    font-size: 13px;
    line-height: 1.3;
  }
}
</style>
