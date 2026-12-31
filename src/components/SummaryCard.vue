<script setup lang="ts">
// The choice for a last look: the view, the place, the night and the price. In one column on a
// phone, and with a card beside the view on desktop.
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { panel, placeTitle, summary as copy } from '@/copy'
import type { Group } from '@/engine'
import { SUMMARY_CARD_WIDTH, useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import HoursRow from './HoursRow.vue'
import PlanInset from './PlanInset.vue'
import PriceSplit from './PriceSplit.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import ViewChips from './ViewChips.vue'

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
/** One column has no room for what its view shows anyway. */
const chips = computed(() =>
  hasCard.value ? view.value.chips : view.value.chips.filter(({ text }) => text !== copy.shown),
)
</script>

<template>
  <article class="choice">
    <div class="place">
      <div class="view">
        <SeatViewCanvas :place="place" :label="previewLabel" whole-stage />
      </div>
      <div class="facts">
        <div>
          <h2>{{ placeTitle(place, label) }}</h2>
          <ViewChips class="chips" :rating="view.rating" :chips="chips" :plain="!hasCard" />
        </div>
        <PlanInset v-if="hasCard" class="inset" :place="place" />
      </div>
    </div>
    <div class="card">
      <template v-if="hasCard">
        <p class="event wide">{{ copy.event }}</p>
        <p class="when">{{ copy.when }}</p>
      </template>
      <p v-else class="when">
        <strong class="event wide">{{ copy.event }}</strong> · {{ copy.whenShort }}
      </p>
      <HoursRow class="hours" :stacked="hasCard" />
      <PriceSplit :place="place" />
      <AppButton class="complete" @click="$emit('complete')">{{ copy.complete }}</AppButton>
      <p class="note">{{ copy.note }}</p>
    </div>
  </article>
</template>

<style scoped>
.choice {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 384px;
  align-items: start;
  gap: 32px;
}
/* Up to the end of the screen: the view takes what the words leave. */
.place {
  display: flex;
  flex-direction: column;
  height: max(380px, 100dvh - 185px);
}
.view {
  position: relative;
  flex: 1;
  overflow: clip;
  border-radius: var(--radius-card);
}
.view :deep(canvas) {
  position: absolute;
  inset: 0;
}
.facts {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-20);
  min-height: 80px;
  margin-top: var(--space-20);
}
h2,
p {
  margin: 0;
}
h2 {
  font-size: 29px;
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.028em;
}
.chips {
  margin-top: var(--space-8);
}
.inset {
  --inset-width: 124px;
  --inset-height: 66px;

  flex: none;
  background: var(--night);
}
.card {
  padding: var(--space-24) var(--space-28);
  border-radius: var(--radius-card);
  background: var(--white);
}
.event {
  color: var(--ink);
  font-size: 23px;
  font-weight: 800;
  line-height: 1.2;
}
.when {
  margin-top: var(--space-4);
  color: var(--mute);
  font-size: 14.5px;
  white-space: nowrap;
}
.hours {
  margin: var(--space-16) 0;
  padding: var(--space-16) 0;
  border: solid var(--line);
  border-width: 1px 0;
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
/* One column, as high as the screen. */
@container app (max-width: 1023.98px) {
  .choice {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
  }
  .place {
    flex: 1;
    height: auto;
  }
  .view {
    min-height: 100px;
    border-radius: var(--radius-button);
  }
  .facts {
    min-height: 0;
    margin-top: var(--space-14);
  }
  h2 {
    font-size: 21px;
  }
  .chips {
    margin-top: 2px;
  }
  .card {
    padding: 0;
    border-radius: 0;
    background: none;
  }
  .event {
    font-size: 14.5px;
  }
  .when {
    margin-top: 11px;
    font-size: 13.5px;
    white-space: normal;
  }
  .hours {
    margin: var(--space-10) 0;
    padding: var(--space-8) 0;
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
