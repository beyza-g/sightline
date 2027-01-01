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
import HoursRow from './HoursRow.vue'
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
/** The title of the standing area has the number already. */
const together = computed(() => (props.place.pit ? '' : copy.together(props.place.size)))
/** The lines under the title: with more of them the plan and the times have less room. */
const lines = computed(() => [together.value, warning.value].filter(Boolean).length)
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
    <div class="card" :data-lines="lines">
      <div>
        <h2>{{ placeTitle(place, label) }}</h2>
        <p v-if="together" class="together">{{ together }}</p>
        <p v-if="warning" class="warning">
          <RatingChip :rating="view.rating" /><span>· {{ warning }}</span>
        </p>
      </div>
      <PlanInset v-if="hasCard" class="plan" :place="place" />
      <div class="night">
        <p class="event wide">{{ copy.event }}</p>
        <!-- The start is in the times. Without them it is in the date. -->
        <p v-if="hasCard" class="when with-times">{{ copy.when }}</p>
        <p class="when alone">{{ copy.date }}</p>
        <p class="when alone">{{ copy.venue }}</p>
      </div>
      <HoursRow v-if="hasCard" />
      <PriceSplit :place="place" />
      <div class="end">
        <AppButton class="complete" @click="$emit('complete')">{{ copy.complete }}</AppButton>
        <p class="note">{{ copy.note }}</p>
      </div>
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
  height: max(425px, 100dvh - 185px);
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
/* The spare height is the same between all groups. */
.card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--space-14);
  container: summary-card / size;
  padding: var(--space-24) var(--space-28);
  border-radius: var(--radius-card);
  background: var(--white);
}
.card > * {
  flex: none;
}
/* In a low window the plan gets smaller first. */
.card .plan {
  flex: 0 1 176px;
  width: 100%;
  min-height: 0;
  background: var(--night);
}
.alone {
  display: none;
}
/*
 * The height inside the card. The groups need 413px with the times and without the plan, and 487px
 * with a plan of 60px, its least height. Each line under the title needs 24px more.
 */
@container summary-card (max-height: 486.98px) {
  .card[data-lines='0'] .plan {
    display: none;
  }
}
@container summary-card (max-height: 510.98px) {
  .card[data-lines='1'] .plan {
    display: none;
  }
}
@container summary-card (max-height: 534.98px) {
  .card[data-lines='2'] .plan {
    display: none;
  }
}
@container summary-card (max-height: 412.98px) {
  .card[data-lines='0'] :is(.hours, .with-times) {
    display: none;
  }
  .card[data-lines='0'] .alone {
    display: block;
  }
}
@container summary-card (max-height: 436.98px) {
  .card[data-lines='1'] :is(.hours, .with-times) {
    display: none;
  }
  .card[data-lines='1'] .alone {
    display: block;
  }
}
@container summary-card (max-height: 460.98px) {
  .card[data-lines='2'] :is(.hours, .with-times) {
    display: none;
  }
  .card[data-lines='2'] .alone {
    display: block;
  }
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
.together,
.warning {
  margin-top: var(--space-4);
  font-size: 14.5px;
  line-height: 20px;
}
.together {
  color: var(--mute);
}
.warning {
  display: flex;
  flex-wrap: wrap;
  gap: 0 5px;
  color: var(--low-text);
  font-size: 14px;
  font-weight: 600;
}
.warning .rating {
  gap: 6px;
  font-size: inherit;
}
.event {
  font-size: 21px;
  font-weight: 800;
  line-height: 1.25;
}
.when {
  color: var(--mute);
  font-size: 14.5px;
  line-height: 21px;
}
.card .price {
  padding-top: var(--space-14);
  border-top: 1px solid var(--line);
}
.complete {
  width: 100%;
  min-height: 56px;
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
    display: block;
    container-type: normal;
    padding: 0;
    border-radius: 0;
    background: none;
  }
  h2 {
    font-size: 21px;
  }
  .together,
  .warning {
    margin-top: 2px;
  }
  .night {
    /* As far from the place as from the price, with its line: three groups. */
    margin: 22px 0 var(--space-12);
  }
  .alone {
    display: block;
  }
  .event {
    font-size: 17px;
  }
  .when {
    font-size: 14px;
    line-height: 20px;
  }
  .card .price {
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
  /* A short phone: the view needs the height more. */
  @media (max-height: 639.98px) {
    .night {
      margin-top: var(--space-12);
    }
  }
}
</style>
