<script setup lang="ts">
// The choice as a ticket: the view from the place, and what comes with it.
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { panel, placeTitle, summary as copy } from '@/copy'
import type { Group } from '@/engine'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import HoursRow from './HoursRow.vue'
import PlanInset from './PlanInset.vue'
import PriceSplit from './PriceSplit.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import ViewChips from './ViewChips.vue'

const props = defineProps<{ place: Group }>()
defineEmits<{ complete: [] }>()

const ui = useUiStore()
const engine = useEngine()
const view = computed(() => engine.describeView(props.place))
const label = computed(() => engine.placeLabel(props.place))
const previewLabel = computed(() =>
  panel.preview(label.value, [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
</script>

<template>
  <article class="ticket">
    <div class="preview">
      <SeatViewCanvas :place="place" :label="previewLabel" />
      <PlanInset v-if="!ui.isMobile" class="inset" :place="place" />
    </div>
    <div class="text">
      <h2 class="wide">{{ copy.event }}</h2>
      <p class="when">{{ copy.when }}</p>
      <h3>{{ placeTitle(place, label) }}</h3>
      <ViewChips :rating="view.rating" :chips="view.chips" />
      <HoursRow class="part" />
      <PriceSplit class="part" :place="place" :parts-only="ui.isMobile" />
      <template v-if="!ui.isMobile">
        <AppButton class="complete" @click="$emit('complete')">{{ copy.complete }}</AppButton>
        <p class="note">{{ copy.note }}</p>
      </template>
    </div>
  </article>
  <!-- A phone: the total and the button stay on the screen. -->
  <div v-if="ui.isMobile" class="bar">
    <p class="total">
      <span>{{ copy.total }}</span>
      <strong>{{ engine.formatPrice(place.total) }}</strong>
    </p>
    <AppButton @click="$emit('complete')">{{ copy.complete }}</AppButton>
    <p class="note">{{ copy.note }}</p>
  </div>
</template>

<style scoped>
.ticket {
  display: grid;
  grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
  overflow: clip;
  border-radius: var(--radius-sheet);
  background: var(--white);
  box-shadow: var(--shadow-ticket);
}
.preview {
  position: relative;
  min-height: 420px;
  border-right: 2px dashed var(--ticket-dash);
  /* The gaps of the dashed line show the ticket, not the night. */
  background: var(--night) padding-box;
}
.preview > canvas:first-child {
  position: absolute;
  inset: 0;
}
.inset {
  position: absolute;
  top: var(--pad-preview);
  left: var(--pad-preview);
}
.text {
  display: flex;
  flex-direction: column;
  padding: var(--pad-ticket);
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  font-size: var(--size-ticket-event);
  font-weight: 800;
  line-height: 1;
}
.when {
  margin-top: var(--space-12);
  color: var(--mute);
}
h3 {
  margin: var(--space-20) 0 var(--space-14);
  font-size: 21px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.part {
  margin-top: var(--space-20);
  padding-top: var(--space-18);
  border-top: 1px solid var(--line);
}
.complete {
  margin-top: var(--space-18);
  font-weight: 400;
}
.note {
  margin-top: var(--space-10);
  color: var(--mute);
  font-size: var(--size-small);
  text-align: center;
}
@container app (max-width: 760px) {
  .ticket {
    grid-template-columns: minmax(0, 1fr);
  }
  .when {
    font-size: 14.5px;
  }
  .preview {
    /* 240 px of view, and the dashed line. */
    height: 242px;
    min-height: 0;
    border-right: 0;
    border-bottom: 2px dashed var(--ticket-dash);
  }
  .bar {
    position: sticky;
    bottom: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-8) var(--space-12);
    margin: auto calc(-1 * var(--space-16)) 0;
    padding: var(--space-12) var(--space-20) calc(var(--space-12) + env(safe-area-inset-bottom));
    background: var(--white);
    box-shadow: var(--shadow-ticket);
  }
  .total {
    display: flex;
    flex-direction: column;
  }
  .total span {
    color: var(--mute);
    font-size: 13px;
  }
  .total strong {
    font-size: 21px;
    font-weight: 750;
    line-height: 1.2;
  }
  .bar .note {
    flex: 0 0 100%;
    margin: 0;
    font-size: 13px;
  }
}
</style>
